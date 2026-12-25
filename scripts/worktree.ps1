param(
    [Parameter(Position = 0)]
    [ValidateSet('new', 'list', 'sync', 'merge', 'remove', 'checkpoint', 'help')]
    [string]$Action = 'help',

    [Parameter(Position = 1)]
    [string]$Branch = '',

    [ValidateSet('rebase', 'merge')]
    [string]$Strategy = 'rebase',

    [string]$Base = 'main',
    [switch]$Cleanup,
    [switch]$SkipChecks,
    [switch]$Force
)

$ErrorActionPreference = 'Stop'

function Write-Info([string]$Msg) { Write-Host "[wt] $Msg" -ForegroundColor Cyan }
function Write-Ok([string]$Msg)   { Write-Host "[wt] $Msg" -ForegroundColor Green }
function Write-Warn([string]$Msg) { Write-Host "[wt] $Msg" -ForegroundColor Yellow }
function Write-Err([string]$Msg)  { Write-Host "[wt] ERROR: $Msg" -ForegroundColor Red }

function Get-Worktrees {
    $lines = git worktree list --porcelain 2>&1
    if ($LASTEXITCODE -ne 0) {
        throw "Not inside a Git repository."
    }
    $list = @()
    $cur = $null
    foreach ($line in $lines) {
        if ($line -match '^worktree\s+(.+)$') {
            if ($cur) { $list += [PSCustomObject]$cur }
            $cur = @{ Path = ($Matches[1].Trim() -replace '/', '\'); Head = ''; Branch = '' }
        } elseif ($line -match '^HEAD\s+(.+)$' -and $cur) {
            $cur.Head = $Matches[1].Trim()
        } elseif ($line -match '^branch\s+refs/heads/(.+)$' -and $cur) {
            $cur.Branch = $Matches[1].Trim()
        }
    }
    if ($cur) { $list += [PSCustomObject]$cur }
    return $list
}

function Get-MainRoot([array]$Worktrees) {
    if ($Worktrees.Count -eq 0) { throw "Cannot resolve main worktree root." }
    return $Worktrees[0].Path
}

function Get-SafeDirName([string]$BranchName) {
    return ($BranchName -replace '[\\/:\*\?"<>\|]', '-')
}

function Test-WorktreeClean([string]$RepoPath) {
    $status = git -C $RepoPath status --porcelain
    return ([string]::IsNullOrWhiteSpace(($status -join '')))
}

function Remove-NodeModulesJunction([string]$WtPath) {
    $nmPath = Join-Path $WtPath 'node_modules'
    if (Test-Path -LiteralPath $nmPath) {
        $item = Get-Item -LiteralPath $nmPath -Force
        if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
            Write-Info "Unlinking node_modules junction safely: $nmPath"
            cmd /c rmdir "$nmPath" | Out-Null
            if ($LASTEXITCODE -ne 0) {
                throw "Failed to unlink node_modules junction at $nmPath"
            }
        }
    }
}

function Invoke-QualityChecks([string]$RepoPath) {
    Write-Info "Running npm test & npm run build in $RepoPath ..."
    Push-Location $RepoPath
    try {
        npm test
        if ($LASTEXITCODE -ne 0) { throw "npm test failed in $RepoPath" }
        npm run build
        if ($LASTEXITCODE -ne 0) { throw "npm run build failed in $RepoPath" }
    } finally {
        Pop-Location
    }
    Write-Ok "Checks passed (vitest + tsc + vite build)."
}

function Show-Help {
    @"
WEIPAI Git Worktree Parallel Dev Helper (AI Multi-Agent Workflow)

Usage:
  npm run wt:list
  npm run wt:new        <branch>
  npm run wt:sync       <branch>
  npm run wt:merge      <branch>   (rebase + test/build + ff-only merge, keep worktree)
  npm run wt:land       <branch>   (rebase + test/build + ff-only merge + auto cleanup)
  npm run wt:remove     <branch>
  npm run wt:checkpoint <label>

Advanced flags (call script directly in PowerShell):
  .\scripts\worktree.ps1 merge <branch> -Strategy merge -Cleanup
  .\scripts\worktree.ps1 remove <branch> -Force

Recommended branch naming:
  feat/gameplay-<task>   (src/game/*, src/data/*, src/math/*)
  feat/render-<task>     (src/render/*, public/assets/*)
  feat/ui-<task>         (src/ui/*, src/styles/*, index.html)
  feat/audio-<task>      (src/audio/*)
  fix/<module>-<bug>
  docs/<topic>
"@ | Write-Host
}

if ($Action -eq 'help') {
    Show-Help
    exit 0
}

$worktrees = Get-Worktrees
$mainRoot = Get-MainRoot $worktrees
$repoName = Split-Path $mainRoot -Leaf
$parentDir = Split-Path $mainRoot -Parent
$wtBaseDir = Join-Path $parentDir "$repoName-worktrees"

switch ($Action) {
    'list' {
        Write-Info "Main repository: $mainRoot"
        foreach ($wt in $worktrees) {
            $dirtyLines = @(git -C $wt.Path status --porcelain)
            $state = if ($dirtyLines.Count -eq 0) { 'clean' } else { "$($dirtyLines.Count) dirty" }
            $branchLabel = if ($wt.Branch) { $wt.Branch } else { '(detached)' }
            $role = if ($wt.Path -ieq $mainRoot) { '[MAIN]' } else { '[WT]  ' }
            Write-Host ("  {0} {1,-32} ({2}) -> {3}" -f $role, $branchLabel, $state, $wt.Path)
        }
    }

    'new' {
        if ([string]::IsNullOrWhiteSpace($Branch)) {
            Write-Err "Branch name required. Example: npm run wt:new feat/render-snow"
            exit 1
        }
        git -C $mainRoot check-ref-format --branch $Branch | Out-Null
        if ($LASTEXITCODE -ne 0) {
            Write-Err "Invalid Git branch name: $Branch"
            exit 1
        }

        $existing = $worktrees | Where-Object { $_.Branch -eq $Branch } | Select-Object -First 1
        if ($existing) {
            Write-Warn "Worktree for branch '$Branch' already exists at: $($existing.Path)"
            exit 0
        }

        if (-not (Test-Path -LiteralPath $wtBaseDir)) {
            New-Item -ItemType Directory -Path $wtBaseDir | Out-Null
        }

        $safeDir = Get-SafeDirName $Branch
        $wtPath = Join-Path $wtBaseDir $safeDir
        if (Test-Path -LiteralPath $wtPath) {
            Write-Err "Target directory already exists: $wtPath"
            exit 1
        }

        git -C $mainRoot show-ref --verify --quiet "refs/heads/$Branch"
        $branchExists = ($LASTEXITCODE -eq 0)

        if ($branchExists) {
            Write-Info "Attaching existing branch '$Branch' to worktree: $wtPath"
            git -C $mainRoot worktree add $wtPath $Branch
        } else {
            Write-Info "Creating branch '$Branch' from '$Base' in worktree: $wtPath"
            git -C $mainRoot worktree add -b $Branch $wtPath $Base
        }
        if ($LASTEXITCODE -ne 0) { throw "git worktree add failed." }

        $mainNm = Join-Path $mainRoot 'node_modules'
        $wtNm = Join-Path $wtPath 'node_modules'
        if ((Test-Path -LiteralPath $mainNm) -and -not (Test-Path -LiteralPath $wtNm)) {
            Write-Info "Linking shared node_modules via Windows Junction (0 disk cost)..."
            New-Item -ItemType Junction -Path $wtNm -Target $mainNm | Out-Null
        }

        Write-Ok "Worktree ready!"
        Write-Host "  Path   : $wtPath"
        Write-Host "  Branch : $Branch"
        Write-Host "  Dev    : cd `"$wtPath`" ; npx vite --port 5174"
        Write-Host "  Note   : If this branch installs new npm packages, unlink node_modules first (cmd /c rmdir node_modules) then run npm install."
    }

    'sync' {
        if ([string]::IsNullOrWhiteSpace($Branch)) {
            Write-Err "Branch name required. Example: npm run wt:sync feat/render-snow"
            exit 1
        }
        $target = $worktrees | Where-Object { $_.Branch -eq $Branch } | Select-Object -First 1
        if (-not $target) {
            Write-Err "No active worktree found for branch '$Branch'."
            exit 1
        }
        if (-not (Test-WorktreeClean $target.Path)) {
            Write-Err "Worktree '$($target.Path)' has uncommitted changes. Commit or stash before syncing."
            exit 1
        }

        Write-Info "Rebasing '$Branch' onto latest '$Base' for a clean linear history..."
        git -C $target.Path rebase $Base
        if ($LASTEXITCODE -ne 0) {
            $conflicts = git -C $target.Path diff --name-only --diff-filter=U
            Write-Warn "Rebase paused due to merge conflicts in:"
            foreach ($f in $conflicts) { Write-Host "  - $f" -ForegroundColor Yellow }
            Write-Host ""
            Write-Host "AI Conflict Resolution Next Steps:"
            Write-Host "  1. Ask your AI agent in '$($target.Path)' to inspect conflicts vs '$Base' and resolve them."
            Write-Host "  2. Run: git -C `"$($target.Path)`" add <resolved-files>"
            Write-Host "  3. Run: git -C `"$($target.Path)`" rebase --continue"
            Write-Host "  (Or cancel with: git -C `"$($target.Path)`" rebase --abort)"
            exit 2
        }
        Write-Ok "Branch '$Branch' is now linearly rebased onto '$Base'."
    }

    'merge' {
        if ([string]::IsNullOrWhiteSpace($Branch)) {
            Write-Err "Branch name required. Example: npm run wt:land feat/render-snow"
            exit 1
        }
        if ($Branch -eq $Base) {
            Write-Err "Source branch and base branch cannot both be '$Base'."
            exit 1
        }

        $mainCurrent = (git -C $mainRoot rev-parse --abbrev-ref HEAD).Trim()
        if ($mainCurrent -ne $Base) {
            Write-Err "Main worktree is on '$mainCurrent', expected '$Base'. Switch main worktree to '$Base' first."
            exit 1
        }
        if (-not (Test-WorktreeClean $mainRoot)) {
            Write-Err "Main worktree '$mainRoot' has uncommitted changes. Commit or stash first."
            exit 1
        }

        $target = $worktrees | Where-Object { $_.Branch -eq $Branch } | Select-Object -First 1
        if ($target) {
            if (-not (Test-WorktreeClean $target.Path)) {
                Write-Err "Worktree '$($target.Path)' has uncommitted changes. Commit before merging."
                exit 1
            }
            if ($Strategy -eq 'rebase') {
                Write-Info "Step 1/3: Rebasing '$Branch' onto '$Base'..."
                git -C $target.Path rebase $Base
                if ($LASTEXITCODE -ne 0) {
                    $conflicts = git -C $target.Path diff --name-only --diff-filter=U
                    Write-Warn "Rebase conflict detected in:"
                    foreach ($f in $conflicts) { Write-Host "  - $f" -ForegroundColor Yellow }
                    Write-Host "Resolve with AI in '$($target.Path)', run 'git rebase --continue', then re-run wt:merge."
                    exit 2
                }
            }
            if (-not $SkipChecks) {
                Write-Info "Step 2/3: Running quality checks in worktree..."
                Invoke-QualityChecks $target.Path
            }
        } else {
            git -C $mainRoot show-ref --verify --quiet "refs/heads/$Branch"
            if ($LASTEXITCODE -ne 0) {
                Write-Err "Branch '$Branch' does not exist."
                exit 1
            }
            if ($Strategy -eq 'rebase') {
                Write-Info "Step 1/3: Rebasing '$Branch' onto '$Base'..."
                git -C $mainRoot rebase $Base $Branch
                if ($LASTEXITCODE -ne 0) {
                    Write-Warn "Rebase conflict detected. Resolve with AI, run 'git rebase --continue', then switch back to '$Base'."
                    exit 2
                }
                git -C $mainRoot checkout $Base | Out-Null
            }
        }

        Write-Info "Step 3/3: Integrating '$Branch' into '$Base' using strategy '$Strategy'..."
        if ($Strategy -eq 'rebase') {
            git -C $mainRoot merge --ff-only $Branch
        } else {
            git -C $mainRoot merge --no-ff $Branch -m "merge: integrate $Branch into $Base"
        }
        if ($LASTEXITCODE -ne 0) { throw "Integration into '$Base' failed." }

        if ((-not $target) -and (-not $SkipChecks)) {
            Invoke-QualityChecks $mainRoot
        }

        Write-Ok "Merged '$Branch' into '$Base' ($Strategy)."

        if ($Cleanup) {
            Write-Info "Cleaning up worktree and merged branch '$Branch'..."
            if ($target) {
                Remove-NodeModulesJunction $target.Path
                git -C $mainRoot worktree remove $target.Path
                if ($LASTEXITCODE -ne 0) { throw "Failed to remove worktree '$($target.Path)'." }
            }
            git -C $mainRoot branch -d $Branch
            if ($LASTEXITCODE -ne 0) {
                Write-Warn "Branch '$Branch' could not be deleted automatically."
            }
            git -C $mainRoot worktree prune
            Write-Ok "Cleanup complete."
        }
    }

    'remove' {
        if ([string]::IsNullOrWhiteSpace($Branch)) {
            Write-Err "Branch name required. Example: npm run wt:remove feat/render-snow"
            exit 1
        }
        $target = $worktrees | Where-Object { $_.Branch -eq $Branch } | Select-Object -First 1
        if (-not $target) {
            Write-Err "No active worktree found for branch '$Branch'."
            exit 1
        }
        if ($target.Path -ieq $mainRoot) {
            Write-Err "Refusing to remove the main repository worktree."
            exit 1
        }

        if (-not $Force -and -not (Test-WorktreeClean $target.Path)) {
            Write-Err "Worktree '$($target.Path)' has uncommitted changes. Commit them or re-run with -Force."
            exit 1
        }

        Remove-NodeModulesJunction $target.Path
        if ($Force) {
            git -C $mainRoot worktree remove --force $target.Path
        } else {
            git -C $mainRoot worktree remove $target.Path
        }
        if ($LASTEXITCODE -ne 0) { throw "Failed to remove worktree '$($target.Path)'." }

        if ($Force) {
            git -C $mainRoot branch -D $Branch
        } else {
            git -C $mainRoot branch -d $Branch 2>$null
            if ($LASTEXITCODE -ne 0) {
                Write-Warn "Worktree removed, but branch '$Branch' has unmerged commits so it was kept. Use 'git branch -D $Branch' to force delete."
            }
        }
        git -C $mainRoot worktree prune
        Write-Ok "Removed worktree for '$Branch'."
    }

    'checkpoint' {
        $label = if ([string]::IsNullOrWhiteSpace($Branch)) { Get-Date -Format 'yyyyMMdd-HHmm' } else { Get-SafeDirName $Branch }
        if (-not (Test-WorktreeClean $mainRoot)) {
            Write-Info "Saving dirty workspace as checkpoint commit..."
            git -C $mainRoot add -A
            git -C $mainRoot commit -m "checkpoint: $label"
            if ($LASTEXITCODE -ne 0) { throw "Checkpoint commit failed." }
        }
        $tagName = "cp-$label"
        git -C $mainRoot tag -a $tagName -m "Checkpoint $label"
        if ($LASTEXITCODE -ne 0) { throw "Failed to create tag '$tagName'." }
        $sha = (git -C $mainRoot rev-parse --short HEAD).Trim()
        Write-Ok "Checkpoint saved: tag '$tagName' at $sha"
        Write-Host "  Rollback command if needed: git reset --hard $tagName"
    }
}
