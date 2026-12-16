# Publishing a Windows studio update

Run these commands at the repository root in Bash after the intended commit is on main. The release branch must point at the same commit as the draft release.

```bash
revision=$(git rev-parse HEAD)
tag=windows-${revision:0:7}
gh release create "$tag" --draft --target "$revision" --title "FORMA for Windows x64 · ${revision:0:7}" --notes-file release-notes.md
git push origin "HEAD:refs/heads/release/$tag"
```

The Windows workflow runs tests, packages the studio, builds the launcher and uploads both ZIPs and SHA256SUMS.txt to the draft. Download the draft assets to a fresh directory, verify them with `sha256sum -c SHA256SUMS.txt` and inspect the installer before publishing with `gh release edit "$tag" --draft=false --latest`.

The launcher checks the repository's latest stable release. Keep the windows- tag, full source commit as target and both asset names intact. The studio archive and the installer's embedded archive are identical. The GitHub Actions run ID identifies the build in the studio filename, ZIP comment and desktop script tag. Only a higher build ID can be applied. Publish from a new commit to ship a correction.

The local server never downloads a native executable. The studio ZIP includes the web app, desktop client and all assets. Keep the launcher API backward compatible or announce a one-time installer update when changing native functionality.
