/** The privacy policy (Portuguese, like the product), served at /privacy: the Web Store links to it. */

export const PRIVACY_UPDATED_AT = "28 de novembro de 2026"

export function privacyPolicy(contactEmail: string | undefined): string {
  const contact = contactEmail
    ? `<a href="mailto:${contactEmail}">${contactEmail}</a>`
    : "o endereço de contato publicado na página da extensão na Chrome Web Store"
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Política de privacidade · FocusTab AI</title>
<style>
  body { font: 16px/1.6 system-ui, sans-serif; background: #f6f6f8; color: #1d1d24; margin: 0; padding: 16px }
  main { background: #fff; border-radius: 16px; padding: 32px; max-width: 720px; margin: 24px auto;
    box-shadow: 0 1px 3px #0001 }
  h1 { font-size: 24px; margin-top: 0 } h2 { font-size: 18px; margin-top: 28px }
  li { margin-bottom: 6px } a { color: #4f46e5 } .muted { color: #666; font-size: 14px }
</style>
</head>
<body><main>
<h1>Política de privacidade do FocusTab AI</h1>
<p class="muted">Atualizada em ${PRIVACY_UPDATED_AT}.</p>

<p>O FocusTab AI é uma extensão do Chrome que troca a nova aba por um painel de produtividade:
pomodoro, tarefas, notas, modo foco e, no plano Pro, resumo e checklist de páginas com IA. Esta
política explica que dados a extensão e o servidor dela usam, para quê, e o que você pode fazer
com eles.</p>

<h2>O que fica só no seu navegador</h2>
<p>Tarefas, notas, o estado do pomodoro, a lista de sites do modo foco, o tema e o último resumo ou
checklist gerado ficam no armazenamento local do Chrome, no seu computador. Eles não são enviados ao
nosso servidor nem a ninguém. O bloqueio de sites do modo foco é feito pelo próprio Chrome, com as
regras que você define: a extensão não registra nem envia seu histórico de navegação.</p>

<h2>Sua conta</h2>
<p>Para assinar o Pro e usar a IA, você entra com seu e-mail. O servidor guarda:</p>
<ul>
  <li>seu e-mail;</li>
  <li>os códigos de acesso enviados por e-mail e as sessões abertas, só na forma de resumos
  criptográficos (hashes), nunca o código ou o token em si;</li>
  <li>a situação da sua assinatura (ativa, cancelada, data de renovação), como o Stripe informa;</li>
  <li>quantas respostas da IA você usou em cada dia, para aplicar o limite diário.</li>
</ul>
<p>O código de acesso é enviado por um provedor de e-mail, que recebe seu endereço só para isso.</p>

<h2>Pagamentos</h2>
<p>A assinatura é processada pelo <a href="https://stripe.com/br/privacy">Stripe</a>, em páginas do
próprio Stripe. Os dados do cartão vão direto para ele: o FocusTab AI nunca os vê nem os guarda. Do
Stripe recebemos apenas a identificação do cliente e da assinatura e a situação dela.</p>

<h2>A IA de páginas</h2>
<p>Só quando você clica em <strong>Resumir</strong> ou <strong>Checklist</strong> no ícone da
extensão, ela lê a página aberta naquela aba e envia ao nosso servidor o título, o endereço e o texto
visível dela (até 100 mil caracteres). O servidor repassa esse conteúdo à
<a href="https://www.anthropic.com/legal/privacy">Anthropic</a>, que gera a resposta com o modelo
Claude, e devolve a resposta à extensão. O servidor não guarda o conteúdo da página nem a resposta;
a resposta fica só no seu navegador. Evite usar a IA em páginas com informações que você não quer
compartilhar com esses serviços.</p>

<h2>Para que usamos os dados</h2>
<p>Só para fazer a extensão funcionar: entrar na conta, saber se você é Pro, aplicar o limite diário
da IA e gerar as respostas que você pede. Não vendemos dados, não os usamos para publicidade e não
os compartilhamos com ninguém além dos serviços citados aqui (Stripe, Anthropic, o provedor de e-mail
e a hospedagem do servidor e do banco de dados, nos Estados Unidos).</p>

<h2>Seus direitos e como excluir a conta</h2>
<p>Você pode excluir sua conta a qualquer momento na tela de opções da extensão
(<strong>Excluir conta</strong>): a assinatura é cancelada na hora e seus dados são apagados do
servidor. O Stripe mantém os registros de pagamento que a lei exige. Desinstalar a extensão apaga os
dados locais. Para acessar, corrigir ou pedir a exclusão dos seus dados, ou para qualquer dúvida
sobre esta política, escreva para ${contact}.</p>

<h2>Mudanças</h2>
<p>Se esta política mudar, a data no topo muda junto, e mudanças importantes serão avisadas na
extensão.</p>
</main></body>
</html>`
}
