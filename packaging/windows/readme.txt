FORMA Character Studio for Windows x64
Release windows-@SHORT@
App source https://github.com/madema-art/ccreator/commit/@REV@

Windows 10 or 11 x64 with Windows PowerShell 5.1 and a WebGL 2 browser.
The app, character assets, fonts and face model are included. No Node.js,
Go, Python, Git or online preview service is required.

1. Close existing FORMA tabs. Give the previous local launcher up to two
   minutes to exit. For a spare backup, use Characters > Download on any
   important characters before closing the old version.
2. Extract the complete ZIP into a new folder. Run Install.bat under the
   same Windows account you used before. Administrator rights are unnecessary.
3. Open FORMA from your desktop. To run directly without installation,
   open FORMA.exe in the extracted folder.

The installer checks the executable and installs it in
%LOCALAPPDATA%\FORMA\@DIR@-win1\FORMA.exe. It keeps earlier
versions, user files and settings. Existing FORMA desktop shortcuts pointing
into %LOCALAPPDATA%\FORMA are updated in place. If none are found, it
creates one. The default browser opens the local app at
http://127.0.0.1:36173/ as in previous Windows builds.

Drafts, saved characters and preferences belong to the original browser
profile. Use that same profile and local address. Do not clear site data.
Saves made on a different computer, in private browsing, or at a hosted
preview URL are separate. Import downloaded .forma.json files through
Characters > Import. The app works offline. Opening or refreshing the
studio checks the latest published Windows release on GitHub. FORMA verifies
the studio ZIP before loading it. If you have started editing, save your work
and refresh when ready. Interrupted downloads resume on a later check.

The installer includes a complete offline copy. Updates replace only the
studio and its assets. A future change to the native launcher itself requires
a new Install.bat. To revert to the embedded studio, close FORMA, wait two
minutes and rename %LOCALAPPDATA%\FORMA\Studio-v1 while offline.
This build is unsigned.
