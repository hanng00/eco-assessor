# Pickler connectro

Ingestion for events from and to Pickler.

## Generate Pickler API docs
Suddenly, Pickler decided to provide an API - roughly 1 year too late. To generate a fully typed Typescript client, simply run:
```bash
npx openapi-typescript https://app.pickler.io/api/docs/spec -o ./src/clients/pickler.d.ts

<<< ... loading ... >>>

✨ openapi-typescript 7.9.1
✅ https://app.pickler.io/api/docs/spec → ./src/clients/pickler.d.ts [308.2ms]
```
and the new Typescript client will be generated in `./src/clients/pickler.d.ts`.