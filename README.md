# PH 2022 Voting Advice Application Prototype

This folder contains a transparent, reproducible prototype Voting Advice Application (VAA) for the 2022 Philippine presidential election.

## Files
- `index.html` — frontend shell
- `styles.css` — youth-oriented responsive visual design
- `app.js` — questionnaire, weighted Euclidean matching, and explanation layer
- `vaa_dataset_ph_2022.json` — normalized example dataset with 30 statements and 12 fully populated coded statements for four candidates

## Run locally
Because the app fetches JSON, serve the folder rather than opening the HTML directly:

```bash
cd philippines_2022_vaa
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Methodological caution
This is a prototype dataset, not an official election guide. Candidate positions must be periodically audited and expanded through multi-source triangulation. Neutral (0) can mean a moderate stance, mixed evidence, or insufficient reliable evidence; always check confidence and justification.
