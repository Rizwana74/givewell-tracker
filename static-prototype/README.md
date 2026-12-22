# GiveWell Tracker
Online Donation Calculator and Contribution Tracker (JavaScript, jQuery, DOM, JSON, AJAX).

## Run in VS Code
1. Unzip and open the folder in VS Code.
2. Install the "Live Server" extension.
3. Right-click `index.html` > Open with Live Server.
(AJAX needs a server; double-clicking the file will not load the JSON. Alternative: `python -m http.server 8000`.)

## Structure
- index.html: all views (Home, Calculator, Tracker, About)
- css/styles.css: pastel design system
- js/app.js: calculator, validation, tracker, charts, AJAX, localStorage
- js/galaxy.js: canvas galaxy cursor effect
- data/campaigns.json, data/sample-donations.json: JSON datasets

## Git / GitHub
git init && git add . && git commit -m "feat: initial GiveWell Tracker"
Then push to GitHub and enable Pages (Settings > Pages) to deploy.
