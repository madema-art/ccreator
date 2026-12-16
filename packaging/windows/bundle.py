from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile,ZIP_DEFLATED
from shutil import copyfile
from subprocess import check_output
root=Path("package")
name="FORMA-Windows-x64.zip"
def digest(p):
    with open(p,"rb") as f:
        from hashlib import file_digest
        return file_digest(f,"sha256").hexdigest()
def write(p,text):
    (root/p).write_bytes(text.replace("\n","\r\n").encode("ascii"))
with ZipFile("studio.zip") as z:
    assert not z.testzip()
    assert "assets/index-" in z.read("index.html").decode()
    assert all(a.startswith(("thumbs/","assets/")) or a in ("desktop.js","index.html","credits.txt","forma.ico") for a in z.namelist())
    assert not any(a.endswith((".forma.json",".env",".glb")) for a in z.namelist())
    (root/"Licenses.txt").write_bytes(b'\n\n'.join(z.read(x) for x in ('credits.txt','assets/face/NOTICE.txt','assets/face/LICENSE.txt')))
    print("Embedded files",len(z.namelist()))
rev=b"67995e148f10e4188b9b0e88fabe024ef92abef5"
exe=root/"FORMA.exe"
assert rev in exe.read_bytes()
assert b"127.0.0.1:36173" in exe.read_bytes()
write("Install.bat",Path("install-template.txt").read_text().replace("@HASH@",digest(exe)))
write("Readme.txt",Path("readme.txt").read_text())
with ZipFile(name,"w",compression=ZIP_DEFLATED,compresslevel=2) as z:
    for file in ("Install.bat","Readme.txt","Licenses.txt","FORMA.exe"):
        z.write(root/file,file)
with ZipFile(name) as z:
    assert not z.testzip()
    assert sha256(z.read('FORMA.exe')).hexdigest().encode() in z.read('Install.bat')
    print(z.namelist(),Path(name).stat().st_size)
Path("SHA256SUMS.txt").write_text(digest(name)+"  "+name+"\n")
print(Path("SHA256SUMS.txt").read_text())
