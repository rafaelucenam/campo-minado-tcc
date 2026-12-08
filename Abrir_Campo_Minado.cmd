@echo off
setlocal
where node.exe >nul 2>&1
if errorlevel 1 (
  echo O Node.js nao foi encontrado neste terminal.
  echo Instale o Node.js pelo site https://nodejs.org/ e abra este arquivo novamente.
  pause
  exit /b 1
)

echo Assim que aparecer "Campo Minado em", abra http://127.0.0.1:4173/ no navegador.
echo Mantenha esta janela aberta enquanto estiver usando o aplicativo.
node "%~dp0server.mjs"
if errorlevel 1 pause
