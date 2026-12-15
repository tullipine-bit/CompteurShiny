@echo off
chcp 65001 >nul
title Compteur Shiny pour Souldew - installation
set "APP=%LOCALAPPDATA%\Programs\souldew\resources\app"
if not exist "%APP%\package.json" (
  echo Souldew n'est pas installe sur ce PC.
  echo Installe d'abord Souldew : https://github.com/souldewapp/souldew/releases
  echo puis relance ce fichier.
  pause & exit /b 1
)
findstr /c:"\"version\": \"3.3.2\"" "%APP%\package.json" >nul
if errorlevel 1 (
  echo Attention : ce compteur est fait pour Souldew 3.3.2, et ton Souldew a une autre version.
  echo L'installer quand meme peut empecher Souldew de marcher.
  choice /m "Continuer quand meme"
  if errorlevel 2 exit /b 1
)
tasklist /fi "imagename eq souldew.exe" | find /i "souldew.exe" >nul
if not errorlevel 1 (
  echo Ferme d'abord Souldew completement ^(clic droit sur son icone pres de l'horloge, puis Quitter^).
  pause & exit /b 1
)
set "SAV=%APP%\sauvegarde_avant_compteur"
if not exist "%SAV%" (
  mkdir "%SAV%\web\lib" "%SAV%\web\views" "%SAV%\shared\live" "%SAV%\server\lib" 2>nul
  copy /y "%APP%\web\views\play.mjs" "%SAV%\web\views\" >nul
  copy /y "%APP%\web\views\location.mjs" "%SAV%\web\views\" >nul
  copy /y "%APP%\shared\live\romloc.mjs" "%SAV%\shared\live\" >nul
  copy /y "%APP%\shared\live\parse.mjs" "%SAV%\shared\live\" >nul
  copy /y "%APP%\server\lib\romloc.mjs" "%SAV%\server\lib\" >nul
)
if not exist "%SAV%\server\app.mjs" (
  findstr /c:"ccGet" "%APP%\server\app.mjs" >nul || copy /y "%APP%\server\app.mjs" "%SAV%\server\" >nul
)
xcopy /e /y /q "%~dp0fichiers\*" "%APP%\" >nul
if errorlevel 1 (
  echo La copie a echoue. Essaie avec un clic droit sur ce fichier, puis "Executer en tant qu'administrateur".
  pause & exit /b 1
)
echo.
echo C'est installe ! Lance Souldew et ton jeu : le Compteur Shiny apparait a cote du jeu.
pause
