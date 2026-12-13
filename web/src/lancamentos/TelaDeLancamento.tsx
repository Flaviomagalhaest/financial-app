import { useEffect, useMemo, useState } from "react";
import {
  camposQueMudam,
  favoritar,
  identidadeDe,
  mudarParcela,
  oferecerFavoritar,
  salvarLancamento,
  salvarParcelamento,
  salvarRecorrencia,
  useAvisoDePlanejamento,
  useCadastro,
  useConexao,
  useFaturas,
  useFavoritos,
  useLancamentosComOsDeFora,
  useParcelamentos,
  usePessoas,
  useSugestao,
  useTags,
  type AlcanceDaMudanca,
  type AvisoDeRealizadas,
  type Favorito,
  type LancamentoNaTela,
  type NovoLancamento,
  type Sugestao,
  chaveDaDescricao,
} from "../dados";
import {
  eEstorno,
  indiceDeEstornos,
  nomeDaParte,
  nomePorId,
  numeroDaParcela,
  parteDaParcela,
  parteDoParcelamento,
  restanteDaParte,
  restanteDaParteDoParcelamento,
  restanteDoEstorno,
  somasDasPartes,
  tituloDoFavorito,
  tituloDoLancamento,
} from "./apresentacao";
import { pagaPeloPagamento } from "../cartoes/apresentacao";
import { AvisoDePlanejamento } from "./AvisoDePlanejamento";
import { hoje, mesDepois, rotuloDaData, rotuloDaFatura } from "./datas";
import { comoDigitado, dividirNaProporcao, formatarCentavos } from "./dinheiro";
import { EscolhaDoTipo } from "./EscolhaDoTipo";
import { FolhaDeDetalhes, type SugestaoNaFolha } from "./FolhaDeDetalhes";
import { avisoDasMantidas, comoMuda, divisao, pedidoDo, problemaDo, rotuloDasParcelas, type ParcelamentoNaFolha } from "./parcelamento";
import { problemaDa, regraDa, rotuloDaRecorrencia, type RecorrenciaNaFolha } from "./recorrencia";
import { avisoDasPuladas, ocorrenciasPuladas, parcelasPuladas } from "./puladas";
import { Teclado } from "./Teclado";
import { dividirEmPartes, EditorDePartes, emEdicao, emEdicaoNaProporcao, juntarPartes, partesParaSalvar, problemaDasPartes, proporcaoAposMudar, redividirNaProporcao, type ParteEmEdicao } from "./partes";

type Tipo = "despesa" | "receita";
type Situacao = LancamentoNaTela["situacao"];

/** O último lançamento que quem está com o aparelho criou à mão (o que a recorrência gerou fica de fora). */
function ultimoCriado(lancamentos: LancamentoNaTela[], euId?: string): LancamentoNaTela | undefined {
  // O criado só no aparelho ainda não tem autor nem hora do servidor: é deste aparelho, e o mais novo.
  const criadoEm = (l: LancamentoNaTela) => (l.criado_em ? Date.parse(l.criado_em) : (l.feitoEm ?? Infinity));
  const meus = lancamentos.filter(
    (l) => !l.conflito && !l.exclusao && !l.recorrencia_id && !eEstorno(l) && (l.criado_por ? !euId || l.criado_por === euId : l.naoEnviado),
  );
  return meus.reduce<LancamentoNaTela | undefined>((ultimo, l) => (!ultimo || criadoEm(l) > criadoEm(ultimo) ? l : ultimo), undefined);
}

type Props = {
  id?: string;
  /** O favorito que preenche a tela ao abrir (a grade da Hoje). */
  favoritoId?: string;
  tipoInicial?: Tipo;
  /** O valor já digitado na tela de transferência, ao voltar dela. */
  centavosIniciais?: number;
  /** O estorno da compra `estornoDe`: abre com o que ela tem, e categorias e tags não mudam (ADR 0016). */
  estornoDe?: string;
  /** O estorno avulso novo no cartão `creditoNoCartao`: crédito sem compra ligada, com categoria, tags e pessoa opcionais (ticket 135). */
  creditoNoCartao?: string;
  /** No lançamento novo, a troca para a tela de transferência, levando o valor digitado. */
  onTransferencia?: (centavos: number) => void;
};

/** Novo lançamento (sem `id`) ou edição (com `id`, preenchida pelo que o aparelho mostra). */
export function TelaDeLancamento({ id, favoritoId, estornoDe, creditoNoCartao, tipoInicial = "despesa", centavosIniciais = 0, onTransferencia }: Props) {
  const { contas, cartoes, contasECartoes, categorias, carregado } = useCadastro();
  // O lançamento que se abre, a compra que se estorna e a do estorno que se edita podem estar fora da
  // janela do aparelho (ADR 0025): com internet, vêm do servidor; sem ela, a tela diz que não estão aqui.
  const [compraDoExistente, setCompraDoExistente] = useState<string | null>(null);
  const { lancamentos, foraDoAparelho, lendoLigados } = useLancamentosComOsDeFora(id, estornoDe, compraDoExistente);
  const { dados: parcelamentos } = useParcelamentos();
  const { pessoas, nomeDe, euId } = usePessoas();
  const opcoesDeTags = useTags();
  const sugerir = useSugestao();
  const { favoritos, carregado: favoritosCarregados, semDados: semFavoritos } = useFavoritos();
  const online = useConexao();
  // A identidade nasce no aparelho: reenviar o mesmo pedido nunca duplica.
  const [novoId] = useState(() => crypto.randomUUID());
  const [existente, setExistente] = useState<LancamentoNaTela | null>(null);
  const [tipo, setTipo] = useState<Tipo>(tipoInicial);
  const [centavos, setCentavos] = useState(centavosIniciais);
  const [contaId, setContaId] = useState("");
  const [categoriaIds, setCategoriaIds] = useState<string[]>([]);
  const [data, setData] = useState(hoje);
  const [descricao, setDescricao] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  // A fatura escolhida à mão (o mês, `AAAA-MM-01`); sem ela, o servidor escolhe pela data (ADR 0015).
  const [faturaMes, setFaturaMes] = useState<string | null>(null);
  const [detalhesAbertos, setDetalhesAbertos] = useState(false);
  // A sugestão aparece quando se digita a descrição e some ao escolher uma.
  const [sugerindo, setSugerindo] = useState(false);
  // Sem pessoa, o lançamento é do conjunto (do casal).
  const [pessoa, setPessoa] = useState<string | null>(null);
  // Só a escolha à mão vai ao servidor; sem ela, ele decide pela data (futura nasce prevista).
  const [situacaoEscolhida, setSituacaoEscolhida] = useState<Situacao | null>(null);
  // "Repete? Recorrente": salvar cria a regra, e os previstos o servidor gera ao receber.
  const [recorrencia, setRecorrencia] = useState<RecorrenciaNaFolha | null>(null);
  // "Repete? Parcelado": salvar cria o parcelamento, e as parcelas o servidor gera ao receber.
  const [parcelamento, setParcelamento] = useState<ParcelamentoNaFolha | null>(null);
  // O item tocado em "Conta no planejamento em:"; sem toque, vale a escolha que o lançamento já tem
  // ou, no novo, a última para aquelas categorias.
  const [itemTocado, setItemTocado] = useState<string | null>(null);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  // A ⭐ marcada: o lançamento vira favorito ao salvar.
  const [favoritarAoSalvar, setFavoritarAoSalvar] = useState(false);
  const [favoritoAplicado, setFavoritoAplicado] = useState(false);
  const [estornoAplicado, setEstornoAplicado] = useState(false);
  // O que o estorno novo devolve: uma parte da compra com partes, ou todas as parcelas da compra parcelada (ticket 138).
  const [parteEstornada, setParteEstornada] = useState<string | null>(null);
  const [todasAsParcelas, setTodasAsParcelas] = useState(false);
  const [creditoAplicado, setCreditoAplicado] = useState(false);
  // A parcela que muda pergunta o alcance ao salvar (ticket 136); "só esta" é a edição de sempre.
  const [escolhendoAlcance, setEscolhendoAlcance] = useState(false);
  // O alcance pedido que muda parcelas já realizadas: nada foi gravado até confirmar.
  const [realizadas, setRealizadas] = useState<{ alcance: AlcanceComOutras; aviso: AvisoDeRealizadas } | null>(null);
  // Gravada a mudança, as parcelas que ficaram como estavam porque alguém as mudou à mão ou
  // porque estão numa fatura paga (ticket 171).
  const [mantidas, setMantidas] = useState("");
  // As partes da compra à vista, parcelada ou da recorrência (ADR 0022); sem elas, a compra é uma só.
  const [partes, setPartes] = useState<ParteEmEdicao[] | null>(null);
  // As partes que vieram de um favorito ou sugestão dividem o valor na proporção da última compra;
  // as da parcela, na proporção que o servidor guardou nela (ticket 139); e as da ocorrência da
  // recorrência, na proporção que ela tem (ticket 140): mudar o valor redivide. Mexer no valor de
  // uma parte, ou tirar ou pôr uma, solta a proporção.
  const [proporcao, setProporcao] = useState<number[] | null>(null);

  // Um lançamento novo começa sem a oferta "Favoritar" do anterior.
  useEffect(() => oferecerFavoritar(null), []);

  // Preenche uma vez só, quando o lançamento aparece; o envio da fila não apaga o que se digita.
  useEffect(() => {
    if (!id || existente) return;
    const achado = lancamentos?.find((l) => l.id === id);
    if (!achado) {
      const fora = foraDoAparelho(id);
      if (fora && fora !== "lendo") setErro(fora === "sem-internet" ? "Sem internet: este lançamento não está no aparelho." : "Lançamento não encontrado.");
      return;
    }
    setErro("");
    setExistente(achado);
    setCompraDoExistente(achado.estorno_de ?? null);
    setTipo(achado.tipo);
    setCentavos(achado.valor_centavos);
    setContaId(achado.conta_id);
    setCategoriaIds(achado.categoria_ids);
    setData(achado.data);
    setDescricao(achado.descricao ?? "");
    setTags(achado.tags ?? []);
    setPessoa(achado.pessoa ?? null);
    setFaturaMes(achado.fatura_mes ?? null);
    setPartes(achado.partes?.length ? achado.partes.map(emEdicao) : null);
    if (achado.recorrencia_id && achado.partes?.length) setProporcao(achado.partes.map((p) => p.valor_centavos));
    // A parcela com partes acompanha o valor digitado na proporção guardada (a do aparelho, sem ela,
    // é a dos valores), e as partes dela continuam as do parcelamento.
    if (achado.parcelamento_id && achado.partes?.length) {
      const guardada = achado.proporcao_das_partes;
      setProporcao(guardada?.length === achado.partes.length ? guardada : achado.partes.map((p) => p.valor_centavos));
    }
  }, [id, existente, lancamentos, foraDoAparelho]);

  // O estorno novo (`estornoDe`) ou o que se edita (`existente.estorno_de`) é ligado a uma compra; o de todas as
  // parcelas (`existente.estorno_parcelamento_id`) é ligado ao parcelamento, sem compra.
  const compraId = estornoDe ?? existente?.estorno_de ?? undefined;
  const estornando = !!compraId || !!existente?.estorno_parcelamento_id;
  // O estorno avulso (novo ou o que se edita) não tem compra: leva cartão, valor e data, e o resto é opcional.
  const avulso = !!creditoNoCartao || !!existente?.estorno_avulso;
  const indice = useMemo(() => indiceDeEstornos(lancamentos ?? [], parcelamentos ?? []), [lancamentos, parcelamentos]);
  const compra = compraId ? indice.compras.get(compraId) : undefined;
  // O que o estorno devolve: no que se edita, o que ele já é; no novo, o que a pessoa escolheu.
  const parteDoEstorno = existente ? (existente.estorno_parte_id ?? null) : parteEstornada;
  const eTodas = existente ? !!existente.estorno_parcelamento_id : todasAsParcelas;
  const parcelamentoDoEstorno = parcelamentos?.find((p) => p.id === (existente?.estorno_parcelamento_id ?? compra?.parcelamento_id));
  // O que ainda cabe: o valor da compra (da parte, do parcelamento) menos os outros estornos dela.
  const restante = restanteDoEstorno(compra, parteDoEstorno, eTodas, parcelamentoDoEstorno?.id, indice, existente?.id ?? novoId);

  // As partes que o estorno escolhe: as do parcelamento em "Todas as parcelas" (ticket 160), as da compra no resto, cada uma com o
  // que ainda dá para estornar nela.
  // Em "Todas as parcelas", o valor da parte é a soma dela nas parcelas.
  const partesDoEstorno: { parte: { id: string; descricao?: string; categoria_ids: string[] }; valor: number; resta: number }[] =
    eTodas && parcelamentoDoEstorno?.partes?.length
      ? parcelamentoDoEstorno.partes.map((p) => ({
          parte: p,
          valor: somasDasPartes(parcelamentoDoEstorno).get(p.id) ?? 0,
          resta: restanteDaParteDoParcelamento(parcelamentoDoEstorno.id, p.id, indice, existente?.id ?? novoId),
        }))
      : !eTodas && compra?.partes?.length
        ? compra.partes.map((p) => ({ parte: p, valor: p.valor_centavos, resta: restanteDaParte(compra, p.id, indice, existente?.id ?? novoId) }))
        : [];

  /** Preenche o estorno com o que o alvo dele tem (compra, parte ou parcelamento); o valor é o que ainda cabe. */
  function preencherEstorno(c: NonNullable<typeof compra>, parteId: string | null, todas: boolean) {
    const parcelamento = todas ? parcelamentos?.find((p) => p.id === c.parcelamento_id) : undefined;
    // Em "Todas as parcelas", a parte é a do parcelamento (ticket 160); no resto, a da compra.
    const parte = parteId ? (todas ? parcelamento?.partes : c.partes)?.find((p) => p.id === parteId) : undefined;
    const origem = parte ?? parcelamento ?? c;
    const doEstorno = restanteDoEstorno(c, parteId, todas, c.parcelamento_id ?? undefined, indice, novoId);
    setTipo("despesa");
    setCentavos(Math.max(0, doEstorno));
    setCategoriaIds(origem.categoria_ids);
    setTags(origem.tags ?? []);
    setDescricao(parte?.descricao || c.descricao ? `Estorno ${parte?.descricao || c.descricao}` : "");
    setPessoa(origem.pessoa ?? c.pessoa ?? null);
  }

  /**
   * Troca entre "Só esta parcela" e "Todas as parcelas" levando a parte escolhida: a da parcela vira a do parcelamento de que veio, e
   * o contrário. Sem correspondente, fica a primeira que ainda tem o que estornar.
   */
  function escolherAlcance(todas: boolean) {
    if (!compra) return;
    const regra = parcelamentoDoEstorno;
    const levada = parteDoEstorno ? (todas ? parteDoParcelamento(compra, parteDoEstorno, regra) : parteDaParcela(compra, parteDoEstorno, regra)) : undefined;
    const lista = todas ? (regra?.partes ?? []) : (compra.partes ?? []);
    const resta = (id: string) =>
      todas && regra ? restanteDaParteDoParcelamento(regra.id, id, indice, novoId) : restanteDoEstorno(compra, id, false, regra?.id, indice, novoId);
    const parteId = levada ?? (lista.find((p) => resta(p.id) > 0) ?? lista[0])?.id ?? null;
    escolherEstorno(parteId, todas);
  }

  /** Troca o que o estorno novo devolve e preenche de novo com o que a escolha tem. */
  function escolherEstorno(parteId: string | null, todas: boolean) {
    setParteEstornada(parteId);
    setTodasAsParcelas(todas);
    if (compra) preencherEstorno(compra, parteId, todas);
  }

  // O estorno novo começa com o que a compra tem; na compra com partes, com a primeira parte que ainda tem o que estornar.
  // Preenche uma vez só.
  useEffect(() => {
    if (!estornoDe || estornoAplicado) return;
    if (!compra) {
      const fora = foraDoAparelho(estornoDe);
      if (fora && fora !== "lendo") setErro(fora === "sem-internet" ? "Sem internet: esta compra não está no aparelho." : "Compra não encontrada.");
      return;
    }
    // O que cabe no estorno depende dos ligados (as outras parcelas e os estornos delas), lidos do servidor com internet.
    if (lendoLigados) return;
    // O total do parcelamento limita o restante da parcela: sem a lista dele, o valor sairia o da parcela e não se refaz.
    if (compra.parcelamento_id && !parcelamentos) return;
    setErro("");
    setEstornoAplicado(true);
    const parteId = (compra.partes?.find((p) => restanteDaParte(compra, p.id, indice, novoId) > 0) ?? compra.partes?.[0])?.id ?? null;
    setParteEstornada(parteId);
    setContaId(compra.conta_id);
    setData(hoje());
    preencherEstorno(compra, parteId, false);
  }, [estornoDe, estornoAplicado, compra, indice, foraDoAparelho, novoId, lendoLigados, parcelamentos]);

  // O crédito avulso novo abre no cartão da fatura de onde se veio. Preenche uma vez só.
  useEffect(() => {
    if (!creditoNoCartao || creditoAplicado) return;
    setCreditoAplicado(true);
    setTipo("despesa");
    setContaId(creditoNoCartao);
  }, [creditoNoCartao, creditoAplicado]);

  // Sem escolha, a primeira conta já vem marcada: lançar é um dedo só.
  // O estorno novo só vai para um cartão ativo: o da compra reemitida (arquivado) fica sem escolha até a pessoa marcar o novo.
  const conta = estornoDe || avulso ? (cartoes.some((c) => c.id === contaId) ? contaId : "") : contaId || contas[0]?.id || "";
  /** As categorias que ainda se pode escolher, das que um lançamento anterior traz. */
  const escolhiveis = (ids: string[]) => categorias.filter((c) => !c.arquivada && ids.includes(c.id));
  const categoriasDoTipo = categorias.filter((c) => c.tipo === tipo && (!estornando || categoriaIds.includes(c.id)) && (!c.arquivada || categoriaIds.includes(c.id) || !!existente?.categoria_ids.includes(c.id)));
  const situacao: Situacao =
    situacaoEscolhida ??
    (existente && data === existente.data ? existente.situacao : data > hoje() ? "previsto" : "realizado");
  // Editando, o formulário só vale depois de o lançamento carregar: o preenchimento apagaria o que se digitasse antes.
  const aCarregar = !!id && !existente;
  const estornoPronto = estornando && (!estornoDe || estornoAplicado);
  const problemaDaRecorrencia = recorrencia && problemaDa(recorrencia, data);
  const problemaDoParcelamento = parcelamento && problemaDo(parcelamento, centavos);
  const noCartao = cartoes.some((c) => c.id === conta) || (!!existente && existente.conta_id === conta && !!existente.fatura_mes);
  const parcelas = parcelamento && !problemaDoParcelamento && centavos > 0 ? pedidoDo(parcelamento, centavos, noCartao) : null;
  // No parcelado, a menor parcela também precisa dar um centavo a cada parte, como no servidor.
  const menorParcela = parcelas ? divisao(parcelas).outras : undefined;
  const comPartes = !!partes;
  const podeSalvar =
    centavos > 0 &&
    (partes ? !problemaDasPartes(partes, centavos, menorParcela) : categoriaIds.length > 0 || avulso) &&
    conta !== "" &&
    !enviando &&
    (!id || existente !== null) &&
    !problemaDaRecorrencia &&
    !problemaDoParcelamento &&
    (!estornoDe || estornoAplicado) &&
    (!estornando || (!compra && !parcelamentoDoEstorno) || centavos <= restante);

  const avisoDaRecorrencia = recorrencia ? avisoDasPuladas(ocorrenciasPuladas(recorrencia, data, hoje()), { um: "ocorrência", varios: "ocorrências" }) : "";
  const avisoDoParcelamento = parcelamento ? avisoDasPuladas(parcelasPuladas(parcelamento.parcelas, data, hoje(), noCartao), { um: "parcela", varios: "parcelas" }) : "";
  const rotuloDoParcelamento = parcelamento && (parcelas ? rotuloDasParcelas(parcelas) : `${parcelamento.parcelas}x`);

  // O que a folha de detalhes preencheu, numa linha; a data de hoje e o realizado são o normal e não aparecem.
  const resumo = [
    descricao.trim(),
    ...tags.map((t) => `#${t}`),
    pessoa ? nomeDe(pessoa) : "",
    recorrencia || parcelamento ? "" : faturaMes ? rotuloDaFatura(faturaMes) : "",
    data === hoje() ? "" : recorrencia ? `desde ${rotuloDaData(data)}` : parcelamento && !noCartao ? `1ª parcela ${rotuloDaData(data)}` : rotuloDaData(data),
    recorrencia ? rotuloDaRecorrencia(regraDa(recorrencia, data)) : rotuloDoParcelamento ?? (situacao === "previsto" ? "previsto" : ""),
    parcelamento?.automatico && !noCartao ? "automático" : "",
  ]
    .filter(Boolean)
    .join(" · ");

  // As partes prontas, como entram no favorito: a classificação de cada uma e o valor, que vale como proporção.
  const partesDoModelo = partes && centavos > 0 && !problemaDasPartes(partes, centavos) ? partesParaSalvar(partes, centavos).map(({ descricao, valor_centavos, categoria_ids, tags, pessoa }) => ({ descricao, valor_centavos, categoria_ids, tags, pessoa })) : [];
  const identidadeAtual = identidadeDe({ descricao, tipo, conta_id: conta, categoria_ids: categoriaIds, tags, pessoa, partes: partesDoModelo });
  const favoritavel = categoriaIds.length > 0 || partesDoModelo.length > 0;
  const jaEFavorito = favoritos.some((f) => identidadeDe(f) === identidadeAtual);

  const ultimo = useMemo(() => (id ? undefined : ultimoCriado(lancamentos ?? [], euId)), [id, lancamentos, euId]);
  const vazio = centavos === 0 && categoriaIds.length === 0 && !partes;
  const mostraRepetir = !!ultimo && vazio && !estornando && !avulso;
  const mostraFavoritos = !id && vazio && favoritos.length > 0 && !estornando && !avulso;

  /** Preenche com o último lançamento, com a data de hoje e a situação que ela dá. */
  function repetirUltimo(u: LancamentoNaTela) {
    setTipo(u.tipo);
    setData(hoje());
    setSituacaoEscolhida(null);
    setCentavos(u.valor_centavos);
    if (contasECartoes.some((c) => c.id === u.conta_id)) trocarConta(u.conta_id);
    setCategoriaIds(escolhiveis(u.categoria_ids).map((c) => c.id));
    setDescricao(u.descricao ?? "");
    setTags(u.tags ?? []);
    setPessoa(u.pessoa ?? null);
    if (u.partes?.length) usarPartes(u.partes, u.valor_centavos);
    else {
      setPartes(null);
      setProporcao(null);
    }
  }

  /** A compra com partes: as partes do modelo dividem o total na proporção, e a compra não tem classificação própria. */
  function usarPartes(modelo: { descricao?: string; valor_centavos: number; categoria_ids: string[]; tags?: string[]; pessoa?: string | null }[], total: number) {
    // A categoria que não se pode mais escolher sai; a parte que ficar sem nenhuma pede uma nova.
    setPartes(emEdicaoNaProporcao(modelo, total).map((p) => ({ ...p, categoria_ids: escolhiveis(p.categoria_ids).map((c) => c.id) })));
    setProporcao(modelo.map((p) => p.valor_centavos));
    setCategoriaIds([]);
    setTags([]);
    setPessoa(null);
    setItemTocado(null);
  }

  /** Preenche com o favorito, com o valor padrão (só o ponto de partida: "Salvar" confirma) e a data de hoje. */
  function usarFavorito(f: Favorito) {
    setTipo(f.tipo);
    setData(hoje());
    setSituacaoEscolhida(null);
    setCentavos(f.valor_padrao_centavos);
    if (contasECartoes.some((c) => c.id === f.conta_id)) trocarConta(f.conta_id);
    setDescricao(f.descricao);
    if (f.partes.length) return usarPartes(f.partes, f.valor_padrao_centavos);
    setPartes(null);
    setProporcao(null);
    setCategoriaIds(escolhiveis(f.categoria_ids).map((c) => c.id));
    setTags(f.tags);
    setPessoa(f.pessoa ?? null);
  }

  // O valor mudou: as partes que vieram de um favorito ou sugestão se dividem de novo na mesma proporção.
  useEffect(() => {
    if (!partes) return;
    const novas = redividirNaProporcao(partes, proporcao, centavos);
    if (!novas || partes.every((p, i) => p.valor === novas[i].valor)) return;
    setPartes(novas);
  }, [centavos, proporcao, partes]);

  /** O editor mudou as partes: só a classificação mantém a proporção; valor tocado ou parte posta ou tirada a solta. */
  function mudarPartes(novas: ParteEmEdicao[]) {
    setProporcao(proporcaoAposMudar(proporcao, partes, novas));
    setPartes(novas);
  }

  // O favorito que a grade da Hoje abriu preenche uma vez só, quando a lista e o cadastro já chegaram.
  useEffect(() => {
    if (!favoritoId || favoritoAplicado || !carregado) return;
    const achado = favoritos.find((f) => f.id === favoritoId);
    if (!achado || !favoritosCarregados) {
      if (semFavoritos || (favoritosCarregados && !achado)) setErro("Favorito não encontrado.");
      return;
    }
    setFavoritoAplicado(true);
    usarFavorito(achado);
  });

  /**
   * Preenche conta, categorias, tags e pessoa da sugestão, e o tipo que as categorias têm; o valor e
   * a data ficam como estão. A descrição só é completada quando o digitado é o começo da dela (sem
   * a parcela `(n/total)`); se o casamento foi por uma palavra do meio, fica o digitado (ticket 100).
   */
  function escolher(s: Sugestao) {
    if (chaveDaDescricao(s.descricao).startsWith(chaveDaDescricao(descricao))) {
      setDescricao(s.descricao.replace(/\(\s*\d+\s*\/\s*\d+\s*\)/g, " ").replace(/\s+/g, " ").trim());
    }
    setTipo(s.tipo);
    if (contasECartoes.some((c) => c.id === s.conta_id)) trocarConta(s.conta_id);
    setSugerindo(false);
    if (s.partes.length) {
      // O pacote com partes divide o valor que já está na tela; sem valor, vale o da última compra.
      const total = s.partes.reduce((soma, p) => soma + p.valor_centavos, 0);
      if (centavos <= 0) setCentavos(total);
      return usarPartes(s.partes, centavos > 0 ? centavos : total);
    }
    setPartes(null);
    setProporcao(null);
    setCategoriaIds(escolhiveis(s.categoria_ids).map((c) => c.id));
    setTags(s.tags);
    setPessoa(s.pessoa ?? null);
  }

  const sugestoes: SugestaoNaFolha[] = sugerindo && !estornando && !avulso && !partes
    ? sugerir(descricao, { tipo, valor_centavos: centavos, conta_id: conta, data }).map((s) => ({
        descricao: s.descricao.trim(),
        // A conta ou categoria que não se pode mais escolher fica de fora, como ao escolher.
        resumo: [
          s.partes.length ? s.partes.map((p) => `${p.descricao || "Parte"} ${formatarCentavos(p.valor_centavos)}`).join(" + ") : escolhiveis(s.categoria_ids).map((c) => c.nome).join(", "),
          ...s.tags.map((t) => `#${t}`),
          contasECartoes.find((c) => c.id === s.conta_id)?.nome ?? "",
          s.pessoa ? nomeDe(s.pessoa) : "Conjunto",
        ]
          .filter(Boolean)
          .join(" · "),
        onEscolher: () => escolher(s),
      }))
    : [];

  // O titular das faturas da compra no cartão, para avisar da fatura paga.
  const cartaoDaCompra = cartoes.find((c) => c.id === conta);
  const titularDaCompra = cartaoDaCompra ? (cartaoDaCompra.titular_id ?? cartaoDaCompra.id) : "";
  const cartaoDoEstorno = estornando || avulso ? titularDaCompra || conta : "";
  // A da data, as duas seguintes (a compra que o banco lança com atraso, história 73) e a já escolhida.
  const opcoesDeFatura = [...new Set([0, 1, 2].map((n) => mesDepois(data, n)).concat(faturaMes ?? []))].sort();

  // No parcelado, o aviso mostra a 1ª parcela, na fatura que a data dá, e as partes divididas por ela.
  const partesDoAviso = partes && centavos > 0 && !problemaDasPartes(partes, centavos) ? partesParaSalvar(partes, centavos) : undefined;
  const planejamento = useAvisoDePlanejamento(
    {
      id: existente?.id ?? novoId,
      valor_centavos: parcelas ? divisao(parcelas).primeira : centavos,
      categoria_ids: categoriaIds,
      conta_id: conta,
      data,
      fatura_mes: noCartao && !parcelamento ? faturaMes : null,
      situacao,
      partes: partesDoAviso && parcelas ? divididasPor(partesDoAviso, divisao(parcelas).primeira) : partesDoAviso,
      estorno_avulso: avulso,
    },
    itemTocado,
  );
  // A despesa à vista, a parcelada e a recorrente se dividem em partes.
  const podeDividir = !aCarregar && tipo === "despesa" && !estornando && !partes && !avulso;


  /** A compra se divide em duas partes: a primeira com o que ela tinha, a segunda vazia, com o resto do valor. */
  function dividir() {
    setProporcao(null);
    setPartes(dividirEmPartes({ categoria_ids: categoriaIds, tags, pessoa }));
    setCategoriaIds([]);
    setTags([]);
    setPessoa(null);
    setItemTocado(null);
  }

  /** Tirar a penúltima parte: a compra volta a ser uma, com a classificação da parte que ficou. */
  function juntar(fica: ParteEmEdicao) {
    const junta = juntarPartes(fica, descricao);
    setPartes(null);
    setProporcao(null);
    // A compra que se nomeava pelas partes fica com o nome da que sobrou.
    setDescricao(junta.descricao);
    setCategoriaIds(junta.classificacao.categoria_ids);
    setTags(junta.classificacao.tags);
    setPessoa(junta.classificacao.pessoa);
    setItemTocado(junta.item);
  }

  /** As partes com a escolha de item que o aviso de cada uma decidiu (a tocada ou a que ela tinha). */
  const partesASalvar = () =>
    partes ? partesParaSalvar(partes, centavos).map((p) => ({ ...p, item_categoria_id: planejamento.partesComEscolha?.find((x) => x.id === p.id)?.item_categoria_id ?? p.item_categoria_id ?? null })) : [];
  // Sem duas categorias com item, a escolha que o lançamento já tem fica, se a categoria dela ficou.
  // O estorno ligado diminui o item em que a compra conta (o servidor o escolhe): a tela não pergunta nem troca.
  // O avulso tem classificação própria e pergunta o item como a compra (ticket 189).
  // Só o de todas as parcelas sem partes leva a escolha de item do parcelamento, como o servidor (ticket 194).
  const itemDoEstorno = eTodas && !parcelamentoDoEstorno?.partes?.length ? (parcelamentoDoEstorno?.item_categoria_id ?? null) : (existente?.item_categoria_id ?? null);
  const itemEscolhido = estornando
    ? itemDoEstorno
    : (planejamento.escolha ?? (existente?.item_categoria_id && categoriaIds.includes(existente.item_categoria_id) ? existente.item_categoria_id : null));

  /** Outro cartão ou uma conta desfaz a fatura escolhida à mão, como no servidor. */
  function trocarConta(nova: string) {
    if (nova !== conta) setFaturaMes(null);
    setContaId(nova);
  }

  function trocarTipo(novo: Tipo) {
    setTipo(novo);
    setCategoriaIds([]);
    // Só a despesa tem partes.
    if (novo !== "despesa") {
      setPartes(null);
      setProporcao(null);
    }
    // Só a despesa se parcela.
    if (novo !== "despesa") setParcelamento(null);
  }

  /** "Repete?" é uma coisa só: recorrente ou parcelado, nunca os dois. */
  function repetir(mudanca: { recorrencia?: RecorrenciaNaFolha | null; parcelamento?: ParcelamentoNaFolha | null }) {
    if (mudanca.recorrencia !== undefined) setRecorrencia(mudanca.recorrencia);
    if (mudanca.parcelamento !== undefined) setParcelamento(mudanca.parcelamento);
    if (mudanca.recorrencia) setParcelamento(null);
    if (mudanca.parcelamento) setRecorrencia(null);
  }

  function alternar(categoria: string) {
    setCategoriaIds((atuais) =>
      atuais.includes(categoria) ? atuais.filter((c) => c !== categoria) : [...atuais, categoria],
    );
  }

  /** O lançamento como a tela o tem, para salvar. */
  const daTela = (): NovoLancamento => ({
    id: existente?.id ?? novoId,
    tipo,
    valor_centavos: centavos,
    data,
    descricao,
    conta_id: conta,
    // A compra com partes não tem categoria, tag, pessoa nem item próprios (ADR 0022).
    categoria_ids: partes ? [] : categoriaIds,
    pessoa: partes ? null : pessoa,
    fatura_mes: noCartao ? faturaMes : null,
    // O estorno de todas as parcelas é ligado ao parcelamento, sem a parcela (ticket 138).
    ...(compraId && !eTodas && { estorno_de: compraId }),
    ...(compraId && !eTodas && parteDoEstorno && { estorno_parte_id: parteDoEstorno }),
    ...(eTodas && parcelamentoDoEstorno && { estorno_parcelamento_id: parcelamentoDoEstorno.id }),
    ...(eTodas && parcelamentoDoEstorno && parteDoEstorno && { estorno_parte_id: parteDoEstorno }),
    ...(avulso && { estorno_avulso: true }),
    item_categoria_id: partes ? null : itemEscolhido,
    ...(situacaoEscolhida && { situacao: situacaoEscolhida }),
    tags: partes ? [] : tags,
    partes: partesASalvar(),
  });

  // A parcela que o servidor tem pergunta o alcance; a situação é sempre só dela, e não pergunta.
  const parcelaDoServidor = !!existente?.parcelamento_id && !existente.naoEnviado && !existente.conflito && existente.versao !== undefined;
  function aoSalvar() {
    if (parcelaDoServidor && existente && camposQueMudam(daTela(), existente).some((campo) => campo !== "situacao")) return setEscolhendoAlcance(true);
    void salvar();
  }

  /** "Esta e as próximas" ou "Todas": muda o parcelamento e precisa de internet, fora da fila. */
  async function mudarComAlcance(alcance: AlcanceComOutras, confirmarRealizadas: boolean) {
    if (!existente) return;
    setErro("");
    setEnviando(true);
    const { aviso, motivo, mantidas: quantas } = await mudarParcela(existente, daTela(), alcance, confirmarRealizadas);
    setEnviando(false);
    if (aviso) return setRealizadas({ alcance, aviso });
    setRealizadas(null);
    if (motivo) return setErro(`Não foi possível mudar as parcelas: ${motivo}.`);
    if (quantas) return setMantidas(avisoDasMantidas(quantas));
    window.location.hash = "#/historico";
  }

  async function salvar() {
    setErro("");
    setEnviando(true);
    try {
      const eFavorito = jaEFavorito;
      // Vai para a fila, que sobe na hora se houver internet; sem ela, fica como não enviado.
      if (parcelamento)
        await salvarParcelamento({
          id: novoId,
          tipo: "despesa",
          data,
          descricao,
          conta_id: conta,
          // A compra parcelada com partes também não tem classificação própria (ADR 0022).
          categoria_ids: partes ? [] : categoriaIds,
          item_categoria_id: partes ? null : itemEscolhido,
          tags: partes ? [] : tags,
          pessoa: partes ? null : pessoa,
          partes: partesASalvar(),
          ...pedidoDo(parcelamento, centavos, noCartao),
        });
      else if (recorrencia)
        await salvarRecorrencia({
          id: novoId,
          tipo,
          valor_centavos: centavos,
          descricao,
          conta_id: conta,
          // A regra com partes não tem categoria, tag, pessoa nem item próprios (ADR 0022).
          categoria_ids: partes ? [] : categoriaIds,
          item_categoria_id: partes ? null : itemEscolhido,
          tags: partes ? [] : tags,
          pessoa: partes ? null : pessoa,
          partes: partesASalvar(),
          ...regraDa(recorrencia, data),
        });
      else await salvarLancamento(daTela(), !existente, existente ?? undefined);
      if (!existente && !estornando && !avulso) {
        // Favoritar precisa de internet (ADR 0011): sem ela, nem a ⭐ vale nem se oferece.
        const modelo = { id: crypto.randomUUID(), descricao: descricao.trim(), tipo, conta_id: conta, categoria_ids: partes ? [] : categoriaIds, tags: partes ? [] : tags, pessoa: partes ? null : pessoa, valor_centavos: centavos, partes: partesDoModelo };
        if (favoritarAoSalvar && !eFavorito) void favoritar(modelo).then((motivo) => motivo && oferecerFavoritar(modelo));
        else oferecerFavoritar(online && !eFavorito ? modelo : null);
      }
      window.location.hash = "#/historico";
    } catch {
      setErro(`Não foi possível guardar ${parcelamento ? "o parcelamento" : recorrencia ? "a recorrência" : "o lançamento"} no aparelho.`);
    } finally {
      setEnviando(false);
    }
  }

  if (mantidas)
    return (
      <section className="lancamento">
        <h2>Editar lançamento</h2>
        <p role="status">Parcelas mudadas. {mantidas}</p>
        <a href="#/historico">Voltar ao Histórico</a>
      </section>
    );

  return (
    <section className="lancamento">
      <h2>{avulso ? (id ? "Editar crédito" : "Lançar crédito") : estornando ? (id ? "Editar estorno" : "Estornar compra") : id ? "Editar lançamento" : "Novo lançamento"}</h2>
      {!estornando && !avulso && <EscolhaDoTipo tipo={tipo} comTransferencia={!!onTransferencia} onMudar={(t) => aCarregar || (t === "transferencia" ? onTransferencia?.(centavos) : trocarTipo(t))} />}
      <p className="valor" data-testid="valor" aria-live="polite">
        {formatarCentavos(centavos)}
      </p>
      {estornando && compra && !eTodas && (
        <p className="vazio">
          Compra “{tituloDoLancamento(compra, categorias)}” de {formatarCentavos(compra.valor_centavos)}: ainda dá para estornar até {formatarCentavos(restante)}.
        </p>
      )}
      {estornando && eTodas && parcelamentoDoEstorno && (
        <p className="vazio">
          Todas as parcelas de “{parcelamentoDoEstorno.descricao || "compra parcelada"}”, {formatarCentavos(parcelamentoDoEstorno.valor_total_centavos)} em {parcelamentoDoEstorno.parcelas}x: ainda dá para estornar até{" "}
          {formatarCentavos(restante)}. O estorno entra inteiro na fatura em que aparecer.
        </p>
      )}
      {estornoPronto && partesDoEstorno.length > 0 && (
        <fieldset aria-label="Parte estornada" disabled={!!existente}>
          <legend>Parte estornada</legend>
          {partesDoEstorno.map(({ parte: p, valor, resta }) => {
            return (
              <label key={p.id}>
                <input type="radio" name="parte-estornada" checked={parteDoEstorno === p.id} disabled={!existente && resta <= 0} onChange={() => escolherEstorno(p.id, eTodas)} />
                {nomeDaParte(p, categorias)} — {formatarCentavos(valor)}, ainda dá para estornar {formatarCentavos(Math.max(0, resta))}
              </label>
            );
          })}
        </fieldset>
      )}
      {estornoPronto && !existente && compra?.parcelamento_id && parcelamentoDoEstorno && (
        <fieldset aria-label="Quanto estornar da compra parcelada">
          <legend>Quanto estornar</legend>
          <label>
            <input type="radio" name="alcance-do-estorno" checked={!eTodas} onChange={() => escolherAlcance(false)} />
            Só esta parcela{compra.parcela && compra.parcelas ? ` (${numeroDaParcela(compra.parcela, compra.parcelas)})` : ""}
          </label>
          <label>
            <input type="radio" name="alcance-do-estorno" checked={eTodas} onChange={() => escolherAlcance(true)} />
            Todas as parcelas
          </label>
        </fieldset>
      )}
      {estornoPronto && estornoDe && conta === "" && cartoes.length > 0 && (
        <p className="vazio">O cartão da compra está arquivado: marque o cartão que recebe o estorno.</p>
      )}
      {avulso && <p className="vazio">Crédito que aparece na fatura sem uma compra: diminui a fatura e o mês. A categoria, as tags e a pessoa são opcionais.</p>}
      {(estornoPronto || avulso) && cartaoDoEstorno && <FaturaDoEstorno cartaoId={cartaoDoEstorno} data={data} faturaMes={faturaMes} />}
      <button type="button" className="resumo" disabled={aCarregar} onClick={() => setDetalhesAbertos(true)}>
        Detalhes: {resumo || "+ descrição, tags, pessoa, data"}
      </button>
      {mostraRepetir && (
        <button type="button" className="repetir" onClick={() => repetirUltimo(ultimo)}>
          Repetir último: {tituloDoLancamento(ultimo, categorias)},{" "}
          {formatarCentavos(ultimo.valor_centavos)} · {ultimo.categoria_ids.map((c) => nomePorId(categorias, c)).join(", ")} · {nomePorId(contasECartoes, ultimo.conta_id)}
        </button>
      )}
      {mostraFavoritos && (
        <div className="fileira rolavel" role="group" aria-label="Favoritos">
          {favoritos.map((f) => (
            <button type="button" key={f.id} className="repetir favorito" onClick={() => usarFavorito(f)}>
              <span aria-hidden="true">⭐ </span>
              {tituloDoFavorito(f, categorias)} · {formatarCentavos(f.valor_padrao_centavos)}
            </button>
          ))}
        </div>
      )}
      {!id && !estornando && !avulso && favoritavel && (
        <button
          type="button"
          className="estrela"
          aria-pressed={jaEFavorito || favoritarAoSalvar}
          disabled={jaEFavorito || !online}
          onClick={() => setFavoritarAoSalvar((marcada) => !marcada)}
        >
          {jaEFavorito ? "⭐ É favorito" : favoritarAoSalvar ? "⭐ Será favorito" : "☆ Marcar como favorito"}
        </button>
      )}
      {!id && !estornando && !avulso && !online && favoritavel && <p className="vazio">Favoritar precisa de internet.</p>}
      <h3>{estornando || avulso ? "Cartão" : "Conta ou cartão"}</h3>
      <div className="fileira rolavel">
        {!estornando && !avulso && contas.map((c) => (
          <button type="button" key={c.id} className={`ficha${c.id === conta ? " marcada" : ""}`} aria-pressed={c.id === conta} disabled={aCarregar} onClick={() => trocarConta(c.id)}>
            {c.nome}
          </button>
        ))}
        {cartoes.map((c) => (
          <button type="button" key={c.id} className={`ficha${c.id === conta ? " marcada" : ""}`} aria-pressed={c.id === conta} disabled={aCarregar} onClick={() => trocarConta(c.id)}>
            <span aria-hidden="true">💳 </span>
            {c.nome}
          </button>
        ))}
        {carregado && !estornando && !avulso && contas.length === 0 && (
          <p className="vazio">
            Nenhuma conta. <a href="#/contas-e-categorias">Cadastrar</a>
          </p>
        )}
      </div>
      {partes ? (
        <EditorDePartes
          partes={partes}
          total={centavos}
          menorParcela={menorParcela}
          categorias={categorias.filter((c) => c.tipo === "despesa" && (!c.arquivada || partes.some((p) => p.categoria_ids.includes(c.id)) || !!existente?.partes?.some((p) => p.categoria_ids.includes(c.id))))}
          pessoas={pessoas}
          opcoesDeTags={opcoesDeTags}
          onMudar={mudarPartes}
          onJuntar={juntar}
          avisoDaParte={(p) => {
            const i = partes.findIndex((x) => x.id === p.id);
            const aviso = planejamento.avisosDasPartes[i];
            if (!aviso || p.categoria_ids.length === 0) return null;
            return (
              <AvisoDePlanejamento
                {...planejamento}
                aviso={aviso}
                // A fatura e o "atualizado às" já aparecem uma vez, embaixo das partes.
                noCartao={false}
                atualizadoEm={null}
                escolha={planejamento.partesComEscolha?.[i]?.item_categoria_id ?? null}
                tipo={tipo}
                nomeDaCategoria={(c) => nomePorId(categorias, c)}
                onEscolher={(c) => mudarPartes(partes.map((x) => (x.id === p.id ? { ...x, item_categoria_id: c } : x)))}
              />
            );
          }}
        />
      ) : (
        <>
      <h3>{avulso ? "Categorias (opcional)" : "Categorias"}</h3>
      <div className="fileira rolavel">
        {categoriasDoTipo.map((c) => (
          <button type="button" key={c.id} className={`ficha${categoriaIds.includes(c.id) ? " marcada" : ""}`} aria-pressed={categoriaIds.includes(c.id)} disabled={estornando || aCarregar} onClick={() => alternar(c.id)}>
            {c.nome}
          </button>
        ))}
        {carregado && categoriasDoTipo.length === 0 && (
          <p className="vazio">
            Nenhuma categoria de {tipo}. <a href="#/contas-e-categorias">Cadastrar</a>
          </p>
        )}
      </div>
      {categoriaIds.length > 0 && !estornando && (
        <AvisoDePlanejamento
          {...planejamento}
          tipo={tipo}
          nomeDaCategoria={(c) => nomePorId(categorias, c)}
          onEscolher={setItemTocado}
        />
      )}
        </>
      )}
      {podeDividir && centavos > 0 && (
        <button type="button" className="secundario" onClick={dividir}>
          Dividir em partes
        </button>
      )}
      {partes && (planejamento.noCartao || planejamento.atualizadoEm) && <AvisoDePlanejamento {...planejamento} aviso={null} tipo={tipo} nomeDaCategoria={(c) => nomePorId(categorias, c)} onEscolher={() => undefined} />}
      {titularDaCompra && planejamento.mes && (!existente || existente.mes !== planejamento.mes || existente.valor_centavos !== centavos) && (
        <AvisoDaFaturaPaga cartaoId={titularDaCompra} mes={planejamento.mes} />
      )}
      {/* Editando, o valor só vale depois de o lançamento carregar: a hidratação apagaria o toque. */}
      <Teclado centavos={centavos} onMudar={setCentavos} desativado={aCarregar} />
      {detalhesAbertos && (
        <FolhaDeDetalhes
          descricao={descricao}
          onDescricao={(d) => {
            setDescricao(d);
            setSugerindo(true);
          }}
          sugestoes={sugestoes}
          tags={tags}
          tagsTravadas={estornando}
          pessoaTravada={estornando}
          opcoesDeTags={opcoesDeTags}
          onTags={setTags}
          pessoas={pessoas}
          pessoa={pessoa}
          onPessoa={setPessoa}
          comPartes={comPartes}
          data={data}
          onData={setData}
          situacao={situacao}
          onSituacao={setSituacaoEscolhida}
          fatura={noCartao ? { mes: faturaMes, opcoes: opcoesDeFatura, onMudar: setFaturaMes } : undefined}
          recorrencia={id || estornando || avulso ? undefined : { valor: recorrencia, problema: problemaDaRecorrencia, aviso: avisoDaRecorrencia, onMudar: (r) => repetir({ recorrencia: r }) }}
          parcelamento={
            id || estornando || avulso || tipo !== "despesa"
              ? undefined
              : { valor: parcelamento, noCartao, rotulo: parcelas ? rotuloDasParcelas(parcelas) : "", problema: problemaDoParcelamento, aviso: avisoDoParcelamento, onMudar: (p) => repetir({ parcelamento: p }) }
          }
          onFechar={() => setDetalhesAbertos(false)}
        />
      )}
      {erro && (
        <p role="alert" className="erro">
          {erro}
        </p>
      )}
      {escolhendoAlcance && existente && (
        <div className="aviso" role="group" aria-label="Mudar quais parcelas?">
          <p>Mudar só esta parcela{existente.parcela && existente.parcelas ? ` (${numeroDaParcela(existente.parcela, existente.parcelas)})` : ""} ou as outras também?</p>
          <div className="acoes">
            <button type="button" disabled={enviando} onClick={() => void salvar()}>
              Só esta
            </button>
            <button type="button" disabled={enviando || !online} onClick={() => void mudarComAlcance("esta_e_as_proximas", false)}>
              Esta e as próximas
            </button>
            <button type="button" disabled={enviando || !online} onClick={() => void mudarComAlcance("todas", false)}>
              Todas (inclusive as já realizadas)
            </button>
            <button
              type="button"
              className="secundario"
              onClick={() => {
                setEscolhendoAlcance(false);
                setRealizadas(null);
              }}
            >
              Voltar
            </button>
          </div>
          {!online && <p className="vazio">Sem internet: só esta parcela muda agora; mudar as outras precisa de internet.</p>}
          <p className="vazio">Nas outras, o que alguém mudou à mão fica como está, e as de fatura paga não mudam de valor, data nem fatura.</p>
        </div>
      )}
      {realizadas && existente && (
        <div className="aviso" role="group" aria-label="Parcelas realizadas que mudam">
          <p>Estas parcelas já foram realizadas e mudam também; nada foi gravado ainda.</p>
          <ul>
            {realizadas.aviso.parcelas.map((m) => (
              <li key={m.id}>{comoMuda(m, existente.parcelas ?? m.parcela)}</li>
            ))}
          </ul>
          <div className="acoes">
            <button type="button" disabled={enviando || !online} onClick={() => void mudarComAlcance(realizadas.alcance, true)}>
              Mudar mesmo assim
            </button>
            <button type="button" className="secundario" onClick={() => setRealizadas(null)}>
              Voltar
            </button>
          </div>
        </div>
      )}
      <button type="button" disabled={!podeSalvar || escolhendoAlcance} onClick={aoSalvar}>
        Salvar
      </button>
      <a href="#/historico">Cancelar</a>
    </section>
  );
}

type AlcanceComOutras = Exclude<AlcanceDaMudanca, "so_esta">;

/** As partes com `valor` dividido na proporção dos valores delas (a 1ª parcela, no aviso do parcelado). */
function divididasPor<P extends { valor_centavos: number }>(partes: P[], valor: number): P[] {
  const valores = dividirNaProporcao(partes.map((p) => p.valor_centavos), valor);
  return partes.map((p, i) => ({ ...p, valor_centavos: valores[i] }));
}

/** A fatura em que o estorno vai cair: a escolhida à mão ou a primeira que fecha depois da data (ADR 0015). */
function FaturaDoEstorno({ cartaoId, data, faturaMes }: { cartaoId: string; data: string; faturaMes: string | null }) {
  const { dados: faturas } = useFaturas(cartaoId);
  const mes = faturaMes ?? faturas?.find((f) => f.fechamento && f.fechamento > data)?.mes;
  return mes ? <p>Entra na {rotuloDaFatura(mes)}</p> : null;
}

/** A compra que cai numa fatura paga é recusada (ADR 0021): a tela avisa antes de salvar e leva à correção da fatura. */
function AvisoDaFaturaPaga({ cartaoId, mes }: { cartaoId: string; mes: string }) {
  const { dados: faturas } = useFaturas(cartaoId);
  const fatura = faturas?.find((f) => f.mes === mes);
  if (!fatura || !pagaPeloPagamento(fatura)) return null;
  return (
    <p role="alert" className="erro">
      A {rotuloDaFatura(mes)} está paga e não recebe mais compras nem estornos. <a href={`#/cartoes/${cartaoId}/${mes}`}>Corrigir a fatura</a>
    </p>
  );
}
