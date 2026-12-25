# Vision Assistant

A voice assistant for blind and low-vision people. It greets the person, opens the camera, listens to a spoken question such as "What is around me right now?", and speaks a description of the scene.

## Files

| File | What it does |
|---|---|
| `server.py` | Python (Flask) server. Holds the answering rules and talks to Claude |
| `templates/index.html` | The page |
| `static/app.js` | Greeting, camera, listening and speaking |
| `static/style.css` | Colours and layout |

## Run it

1. Open this folder in VS Code, then open Terminal > New Terminal.
2. Install the libraries: `pip install -r requirements.txt`
3. Create an API key at https://platform.claude.com/keys/api-keys. The API needs usage credits; Max, Ultra and Team plans include some each month.
4. Rename `.env.example` to `.env` and paste the key after `ANTHROPIC_API_KEY=`.
5. Start it: `python server.py`
6. Open http://localhost:5000 in Chrome and allow the camera and microphone.

Never upload `.env` to GitHub. `.gitignore` already leaves it out.

## Try it on a phone

Phones only allow the camera on a secure (https) address. In VS Code, open the **Ports** panel, choose **Forward a Port**, enter `5000`, and open the https address it gives you in Chrome on the phone. Keep the port private and sign in with the same account, because anyone who can open the address can use up your API credit.

## Put it online for everyone

1. Create a GitHub repository and upload everything in this folder **except `.env`**.
2. At https://render.com choose New > Blueprint and select the repository. Render reads `render.yaml`.
3. Paste your API key when it asks for `ANTHROPIC_API_KEY`.
4. Open the https address it gives you in Chrome on a phone and press **Install on this phone**.

Every question from every user is paid for by your API key. `QUESTIONS_PER_DAY` and `QUESTIONS_PER_PERSON_PER_HOUR` cap this. The counts restart when the server restarts, so also set a spend limit in the Claude Console.

## Safety

Descriptions can be wrong or late. This does not replace a cane, guide dog or sighted guide, and must not be used to decide when to cross a road.
