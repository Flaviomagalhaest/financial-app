import { appendFileSync } from "node:fs";
import type { Reporter, TestCase, TestResult } from "@playwright/test/reporter";

// Reporter do CI (ADR 0026): o teste que falhou e só passou na repetição deixa o job verde, mas
// vira aviso no resumo do job e liga a saída `flaky`, que manda o trace e o vídeo para o artefato.
// Fora do CI (sem GITHUB_STEP_SUMMARY) não escreve nada.
export default class ResumoFlaky implements Reporter {
  private flaky: string[] = [];

  onTestEnd(teste: TestCase, _resultado: TestResult) {
    const nome = teste.titlePath().filter(Boolean).join(" › ");
    if (teste.outcome() === "flaky" && !this.flaky.includes(nome))
      this.flaky.push(nome);
  }

  onEnd() {
    if (this.flaky.length === 0) return;
    for (const nome of this.flaky)
      console.log(`::warning title=Teste intermitente::${nome}`);
    const resumo = process.env.GITHUB_STEP_SUMMARY;
    if (resumo) {
      const linhas = this.flaky.map((nome) => `- \`${nome}\``).join("\n");
      appendFileSync(
        resumo,
        `### ⚠️ Testes intermitentes (passaram só na repetição)\n\n${linhas}\n\n` +
          'Abra um ticket para cada um nesta sessão (AGENTS.md, "Teste intermitente"). ' +
          "Trace e vídeo da falha estão no artefato `testes-com-navegador`.\n",
      );
    }
    if (process.env.GITHUB_OUTPUT)
      appendFileSync(process.env.GITHUB_OUTPUT, "flaky=true\n");
  }
}
