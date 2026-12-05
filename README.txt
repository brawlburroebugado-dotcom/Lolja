DEAD BY NIGHT PROJECT - LOJA ONLINE

1) SERVIDOR (precisa de Node 18 ou mais novo)
   node server.js
   O site (index.html) e a API rodam juntos no mesmo endereco.
   Hospedagem simples: Render, Railway ou um VPS. Suba esta pasta e use o comando acima.
   Use um disco persistente para o arquivo db.json (la ficam contas, pedidos e codigos).

2) VARIAVEIS DE AMBIENTE
   BASE_URL   endereco publico, ex.: https://minhaloja.com  (o Mercado Pago avisa pagamentos nele)
   MP_TOKEN   Access Token do Mercado Pago (gera o Pix de verdade)
   DB_FILE    caminho do banco (opcional)
   DEV=1      MODO TESTE: aprova pagamentos sem cobrar. Nunca use em producao.

   Teste primeiro com DEV=1. Depois use as credenciais de TESTE do Mercado Pago. So entao as de producao.

3) JOGO
   No script WeskerVsSurvivors_v70_conta.txt, procure A.API e troque
   "https://SEU-SITE.com" pelo endereco do seu servidor (sem barra no final).
   Depois do carregamento o jogo mostra Entrar / Criar conta. A mesma conta vale no site.

4) COMO FUNCIONA
   - Cada compra gera UM codigo unico (DBN-XXXX-XXXX-XXXX) para o pacote inteiro.
   - No jogo: Loja > Codigos > cole e confirme. O servidor marca o pacote como resgatado e o site mostra.
   - O jogo envia saldo (Aurixells, Shards, Blood Points) e sobreviventes a cada 25s para a aba Status.
   - Cada partida e contada no servidor (minimo de 40s entre partidas) e alimenta as missoes.
   - Saldo de missoes e credito da loja: so serve para comprar. Nao da para sacar.

5) ATENCAO
   - A integracao com o Mercado Pago (server.js, funcao pay e /api/webhook) nao foi testada com pagamento real.
   - O jogo e um script de executor: o servidor nao consegue impedir que alguem falsifique as partidas.
     Por isso ha limite de frequencia, mas a protecao nao e total.
   - Cobrar dinheiro real usando personagens licenciados (Dead by Daylight, Resident Evil, Stranger Things etc.)
     e rodando em Roblox por executor pode violar direitos autorais e os Termos do Roblox.
