import { defineConfig } from "@playwright/test";
import { clienteId, emissor, endpoint, userPoolId } from "./e2e/cognito-falso";

const urlDoBanco = process.env.DATABASE_URL;

export default defineConfig({
  testDir: "e2e",
  // Com a CPU saturada (4 núcleos ocupados, ou um só dividido com outros processos) o envio da fila
  // leva 6 a 7 vezes mais e passa dos 5 s e 30 s padrão. As esperas só demoram quando o sinal demora
  // (ticket 109).
  timeout: 90_000,
  expect: { timeout: 20_000 },
  // Um teste por vez: os testes dividem os usuários do Cognito falso e um deles derruba as
  // sessões de um usuário.
  workers: 1,
  // No CI o teste que falha é repetido uma vez; o que só passa na repetição vira aviso no resumo do
  // job (ADR 0026). Local não repete: a falha aparece de primeira.
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["./e2e/resumo-flaky.ts"]] : "list",
  // A falha guarda o trace e o vídeo em test-results/, que o CI sobe como artefato (ticket 15 de
  // processo-do-repositorio): a falha intermitente deixa o material para o diagnóstico.
  use: { baseURL: "http://127.0.0.1:4173", trace: "retain-on-failure", video: "retain-on-failure" },
  webServer: [
    {
      command: "node e2e/cognito-falso.ts",
      url: `${emissor}/.well-known/jwks.json`,
      reuseExistingServer: !process.env.CI,
    },
    {
      command:
        "uv run python -m app.migrations && uv run uvicorn app.main:create_app --factory --port 8765",
      cwd: "../backend",
      url: "http://127.0.0.1:8765/api/saude",
      env: {
        DATABASE_URL: urlDoBanco ?? "",
        JWT_EMISSOR: emissor,
        JWT_AUDIENCIA: clienteId,
        PESSOAS: JSON.stringify({ "sub-flavio": "Flávio", "sub-esposa": "Fulana" }),
      },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "npm run build && npm run preview",
      url: "http://127.0.0.1:4173",
      env: {
        VITE_COGNITO_USER_POOL_ID: userPoolId,
        VITE_COGNITO_CLIENTE_ID: clienteId,
        VITE_COGNITO_ENDPOINT: endpoint,
      },
      reuseExistingServer: !process.env.CI,
    },
  ],
});
