FORMA Character Studio for Windows x64
Release windows-26ff512
App source https://github.com/madema-art/ccreator/commit/26ff5121304f27dc20238d0e3047b503d4deaa9c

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
%LOCALAPPDATA%\FORMA\26ff5121304f-win1\FORMA.exe. It keeps earlier
versions, user files and settings. Existing FORMA desktop shortcuts pointing
into %LOCALAPPDATA%\FORMA are updated in place. If none are found, it
creates one. The default browser opens the local app at
http://127.0.0.1:36173/ as in previous Windows builds.

Drafts, saved characters and preferences belong to the original browser
profile. Use that same profile and local address. Do not clear site data.
Saves made on a different computer, in private browsing, or at a hosted
preview URL are separate. Import downloaded .forma.json files through
Characters > Import. The app works offline. Only the optional check for
newer code on GitHub needs a connection.

If needed, close the tabs, wait two minutes and open FORMA.exe from the
earlier version's folder under %LOCALAPPDATA%\FORMA. Your browser data
remains in the same place. This build is unsigned.
