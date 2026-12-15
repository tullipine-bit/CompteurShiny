@echo off
chcp 65001 >nul
title Compteur Shiny pour Souldew - desinstallation
set "APP=%LOCALAPPDATA%\Programs\souldew\resources\app"
set "SAV=%APP%\sauvegarde_avant_compteur"
if not exist "%SAV%" ( echo Pas de sauvegarde trouvee : rien a remettre. & pause & exit /b 1 )
tasklist /fi "imagename eq souldew.exe" | find /i "souldew.exe" >nul
if not errorlevel 1 ( echo Ferme d'abord Souldew completement. & pause & exit /b 1 )
xcopy /e /y /q "%SAV%\*" "%APP%\" >nul
del /q "%APP%\web\lib\shinycounter.mjs" 2>nul
del /q "%APP%\web\lib\shinyguide.mjs" 2>nul
del /q "%APP%\web\lib\ccteams.mjs" 2>nul
del /q "%APP%\web\lib\shinywhere.mjs" 2>nul
rmdir /s /q "%SAV%"
echo Souldew est revenu comme avant.
pause
