import db from "../config/database.js";

function escaparHTML(texto = "") {
  return String(texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function codificarBase64Url(valor) {
  return Buffer.from(valor, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodificarBase64Url(valor = "") {
  const normalizado = String(valor).replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalizado.length % 4 === 0 ? "" : "=".repeat(4 - (normalizado.length % 4));
  return Buffer.from(`${normalizado}${padding}`, "base64").toString("utf8");
}

function codificarAssuntoMIME(assunto) {
  return `=?UTF-8?B?${Buffer.from(String(assunto), "utf8").toString("base64")}?=`;
}

function resolverRemetenteGmail() {
  const origem = (process.env.EMAIL_FROM || "").trim();
  if (!origem) {
    throw new Error("EMAIL_FROM não foi definido para envio via Gmail API.");
  }

  const match = origem.match(/^(.*)<([^<>@]+@[^<>@]+)>$/);
  if (match) {
    const nome = match[1].trim().replace(/^["']|["']$/g, "") || "Visora";
    const email = match[2].trim();
    return {
      nome,
      email,
      cabecalhoFrom: `${codificarAssuntoMIME(nome)} <${email}>`,
    };
  }

  return {
    nome: "Visora",
    email: origem,
    cabecalhoFrom: `${codificarAssuntoMIME("Visora")} <${origem}>`,
  };
}

async function obterAccessTokenGmail() {
  const { GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN } = process.env;

  if (!GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN) {
    throw new Error(
      "As configurações da Gmail API (GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN) não foram definidas corretamente."
    );
  }

  const resposta = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: GMAIL_CLIENT_ID,
      client_secret: GMAIL_CLIENT_SECRET,
      refresh_token: GMAIL_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
    signal: AbortSignal.timeout(15000),
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok || !dados.access_token) {
    throw new Error(
      `Falha ao obter access_token da Gmail API (${resposta.status}): ${dados.error_description || dados.error || "sem detalhe"}`
    );
  }

  return dados.access_token;
}

function montarMensagemMime({ from, to, replyTo, subject, text, html }) {
  const boundary = `visora_boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`;

  const cabecalhos = [
    `From: ${from}`,
    `To: ${to}`,
    `Reply-To: ${replyTo}`,
    `Subject: ${codificarAssuntoMIME(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
  ];

  const corpo = [
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    text,
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    html,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  return `${cabecalhos.join("\r\n")}\r\n\r\n${corpo}`;
}

function extrairCabecalho(headers = [], nome) {
  const alvo = nome.toLowerCase();
  const item = headers.find((h) => String(h?.name || "").toLowerCase() === alvo);
  return item?.value || "";
}

function htmlParaTexto(html = "") {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>|<\/div>|<\/li>|<\/tr>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#039;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extrairCorpoTexto(payload) {
  if (!payload) return "";

  if (payload.mimeType === "text/plain" && payload.body?.data) {
    return decodificarBase64Url(payload.body.data);
  }

  if (Array.isArray(payload.parts)) {
    for (const parte of payload.parts) {
      if (parte.mimeType === "text/plain" && parte.body?.data) {
        return decodificarBase64Url(parte.body.data);
      }
    }

    for (const parte of payload.parts) {
      const textoAninhado = extrairCorpoTexto(parte);
      if (textoAninhado) return textoAninhado;
    }
  }

  if (payload.mimeType === "text/html" && payload.body?.data) {
    return htmlParaTexto(decodificarBase64Url(payload.body.data));
  }

  if (Array.isArray(payload.parts)) {
    for (const parte of payload.parts) {
      if (parte.mimeType === "text/html" && parte.body?.data) {
        return htmlParaTexto(decodificarBase64Url(parte.body.data));
      }
    }
  }

  return payload.body?.data ? decodificarBase64Url(payload.body.data) : "";
}

function limparRespostaCitada(texto = "") {
  const linhas = String(texto).replace(/\r\n/g, "\n").split("\n");
  const limpas = [];

  for (let i = 0; i < linhas.length; i++) {
    const aparada = linhas[i].trim();
    const proxima = (linhas[i + 1] || "").trim();
    const blocoCabecalho = `${aparada} ${proxima}`.trim();

    if (/^em\s+.+escreveu:\s*$/i.test(aparada)) break;
    if (/^em\s+.+escreveu:\s*$/i.test(blocoCabecalho)) break;
    if (/^on\s+.+wrote:\s*$/i.test(aparada)) break;
    if (/^on\s+.+wrote:\s*$/i.test(blocoCabecalho)) break;
    if (/^-{2,}\s*mensagem original\s*-{2,}$/i.test(aparada)) break;
    if (/^>{1,}/.test(aparada)) continue;

    limpas.push(linhas[i]);
  }

  return limpas.join("\n").trim() || String(texto).trim();
}

function extrairCodigoConversa(texto = "") {
  const match = String(texto).match(/\[VISORA-(\d+)\]/i);
  return match ? Number(match[1]) : null;
}

export async function criarConversa(dados) {
  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    const [resultadoConversa] = await conexao.execute(
      `INSERT INTO conversas
      (usuario_id, nome_cliente, sobrenome_cliente, email, empresa, assunto)
      VALUES (?, ?, ?, ?, ?, ?)`,
      [
        dados.usuarioId || null,
        dados.nome,
        dados.sobrenome,
        dados.email,
        dados.empresa || null,
        dados.assunto,
      ]
    );

    const conversaId = resultadoConversa.insertId;

    await conexao.execute(
      `INSERT INTO mensagens
      (conversa_id, autor, mensagem)
      VALUES (?, 'cliente', ?)`,
      [conversaId, dados.mensagem]
    );

    await conexao.commit();

    return {
      id: conversaId,
      mensagem: "Conversa criada com sucesso.",
    };
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

export async function sincronizarRespostasEmail(conversaIdFiltro = null) {
  const accessToken = await obterAccessTokenGmail();
  const remetente = resolverRemetenteGmail();

  const consulta = conversaIdFiltro
    ? `"[VISORA-${Number(conversaIdFiltro)}]"`
    : `"[VISORA-"`;

  const listaUrl = new URL("https://gmail.googleapis.com/gmail/v1/users/me/messages");
  listaUrl.searchParams.set("q", consulta);
  listaUrl.searchParams.set("maxResults", "50");

  const listaResp = await fetch(listaUrl.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(15000),
  });

  const listaDados = await listaResp.json().catch(() => ({}));
  if (!listaResp.ok) {
    throw new Error(
      `Falha ao listar mensagens recebidas na Gmail API (${listaResp.status}): ${listaDados.error?.message || "sem detalhe"}`
    );
  }

  const mensagensLista = Array.isArray(listaDados.messages) ? listaDados.messages : [];
  let importadas = 0;

  for (const item of mensagensLista) {
    const detalheResp = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(item.id)}?format=full`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(15000),
      }
    );

    const msgDetalhe = await detalheResp.json().catch(() => ({}));
    if (!detalheResp.ok) continue;

    const headers = msgDetalhe.payload?.headers || [];
    const assunto = extrairCabecalho(headers, "Subject");
    const de = extrairCabecalho(headers, "From");

    const conversaId =
      extrairCodigoConversa(assunto) ||
      extrairCodigoConversa(msgDetalhe.snippet || "");

    if (!conversaId) continue;
    if (conversaIdFiltro && Number(conversaId) !== Number(conversaIdFiltro)) continue;

    if (de.toLowerCase().includes(remetente.email.toLowerCase())) {
      continue;
    }

    const conversa = await buscarConversaPorId(conversaId);
    if (!conversa) continue;

    const textoBruto = extrairCorpoTexto(msgDetalhe.payload) || msgDetalhe.snippet || "";
    const mensagemLimpa = limparRespostaCitada(textoBruto);
    if (!mensagemLimpa) continue;

    const [jaExiste] = await db.execute(
      `SELECT id
       FROM mensagens
       WHERE conversa_id = ?
         AND autor = 'cliente'
         AND mensagem = ?
       LIMIT 1`,
      [conversaId, mensagemLimpa]
    );

    if (jaExiste.length > 0) continue;

    await db.execute(
      `INSERT INTO mensagens
       (conversa_id, autor, mensagem)
       VALUES (?, 'cliente', ?)`,
      [conversaId, mensagemLimpa]
    );

    await db.execute(
      `UPDATE conversas
       SET status = CASE WHEN status = 'encerrada' THEN status ELSE 'aberta' END,
           atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [conversaId]
    );

    importadas++;
  }

  return { importadas };
}

export async function listarConversas() {
  try {
    await sincronizarRespostasEmail();
  } catch (erro) {
    console.error("Aviso ao sincronizar respostas de e-mail:", erro);
  }

  const [resultado] = await db.execute(
    `SELECT
      c.id,
      c.usuario_id,
      c.nome_cliente,
      c.sobrenome_cliente,
      c.email,
      c.empresa,
      c.assunto,
      c.status,
      c.criado_em,
      c.atualizado_em,

      (
        SELECT m.mensagem
        FROM mensagens m
        WHERE m.conversa_id = c.id
        ORDER BY m.criado_em DESC, m.id DESC
        LIMIT 1
      ) AS ultima_mensagem

    FROM conversas c
    ORDER BY c.atualizado_em DESC`
  );

  return resultado;
}

export async function buscarConversaPorId(id) {
  const [resultado] = await db.execute(
    `SELECT *
     FROM conversas
     WHERE id = ?`,
    [id]
  );

  return resultado[0] || null;
}

export async function listarMensagens(conversaId) {
  try {
    await sincronizarRespostasEmail(conversaId);
  } catch (erro) {
    console.error("Aviso ao sincronizar respostas da conversa:", erro);
  }

  const [resultado] = await db.execute(
    `SELECT *
     FROM mensagens
     WHERE conversa_id = ?
     ORDER BY criado_em ASC, id ASC`,
    [conversaId]
  );

  return resultado;
}

export async function listarConversasPorUsuario(usuarioId) {
  try {
    await sincronizarRespostasEmail();
  } catch (erro) {
    console.error("Aviso ao sincronizar respostas do usuário:", erro);
  }

  const [resultado] = await db.execute(
    `SELECT
      id,
      nome_cliente,
      sobrenome_cliente,
      email,
      assunto,
      status,
      criado_em,
      atualizado_em
     FROM conversas
     WHERE usuario_id = ?
     ORDER BY atualizado_em DESC`,
    [usuarioId]
  );

  return resultado;
}

export async function criarMensagemCliente(conversaId, mensagem) {
  if (!mensagem || !mensagem.trim()) {
    throw new Error("A mensagem não pode estar vazia.");
  }

  const conexao = await db.getConnection();

  try {
    await conexao.beginTransaction();

    const [resultadoConversa] = await conexao.execute(
      `SELECT id
       FROM conversas
       WHERE id = ?
       FOR UPDATE`,
      [conversaId]
    );

    if (resultadoConversa.length === 0) {
      throw new Error("Conversa não encontrada.");
    }

    const [resultado] = await conexao.execute(
      `INSERT INTO mensagens
      (conversa_id, autor, mensagem)
      VALUES (?, 'cliente', ?)`,
      [conversaId, mensagem.trim()]
    );

    await conexao.execute(
      `UPDATE conversas
       SET status = 'aberta',
           atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [conversaId]
    );

    await conexao.commit();

    return {
      id: resultado.insertId,
      mensagem: "Mensagem enviada com sucesso.",
    };
  } catch (erro) {
    await conexao.rollback();
    throw erro;
  } finally {
    conexao.release();
  }
}

async function enviarEmailResposta(conversa, mensagem) {
  const accessToken = await obterAccessTokenGmail();
  const remetente = resolverRemetenteGmail();

  const nomeCliente = escaparHTML(
    `${conversa.nome_cliente} ${conversa.sobrenome_cliente}`
  );

  const assunto = escaparHTML(conversa.assunto);
  const mensagemHTML = escaparHTML(mensagem).replace(/\n/g, "<br>");

  const codigoConversa = `[VISORA-${conversa.id}]`;
  const assuntoEmail = `Re: ${codigoConversa} ${conversa.assunto}`;

  const textoPlain = `Olá, ${conversa.nome_cliente}!

Sua solicitação está registrada sob o código ${codigoConversa}.

${mensagem}

Caso tenha outras dúvidas, basta responder diretamente a este e-mail.

Atenciosamente,
Equipe Visora`;

  const htmlCorpo = `
      <div style="
        font-family: Arial, sans-serif;
        color: #273B31;
        max-width: 600px;
        margin: auto;
        padding: 32px 24px;
      ">

        <h2 style="
          color: #3A5A40;
          margin-bottom: 24px;
        ">
          Visora
        </h2>

        <p>Olá, ${nomeCliente}!</p>

        <p>
          Estamos respondendo à sua solicitação:
          <strong>${assunto}</strong>
        </p>

        <div style="
          padding: 20px;
          background-color: #F2F5F0;
          border-left: 4px solid #588157;
          border-radius: 8px;
          margin: 24px 0;
          line-height: 1.7;
        ">
          ${mensagemHTML}
        </div>

        <p>
          Ficou com alguma dúvida?
          <strong>Responda diretamente a este e-mail.</strong>
          Nossa equipe receberá sua mensagem.
        </p>

        <p style="
          margin-top: 32px;
          line-height: 1.7;
        ">
          Atenciosamente,<br>
          <strong>Equipe Visora</strong>
        </p>

        <hr style="
          border: none;
          border-top: 1px solid #DAD7CD;
          margin: 28px 0;
        ">

        <p style="
          font-size: 12px;
          color: #7E9971;
        ">
          Protocolo de atendimento: ${codigoConversa}
        </p>

      </div>
    `;

  const mimeRaw = montarMensagemMime({
    from: remetente.cabecalhoFrom,
    to: conversa.email,
    replyTo: remetente.email,
    subject: assuntoEmail,
    text: textoPlain,
    html: htmlCorpo,
  });

  const resposta = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        raw: codificarBase64Url(mimeRaw),
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  const dadosResposta = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(
      `Falha ao enviar e-mail pela Gmail API (${resposta.status}): ${dadosResposta.error?.message || "sem detalhe"}`
    );
  }

  return {
    messageId: dadosResposta.id,
    codigoConversa,
  };
}

export async function responderConversa(conversaId, mensagem) {
  const texto = typeof mensagem === "string"
    ? mensagem.trim()
    : "";

  if (!texto) {
    throw new Error("A resposta não pode estar vazia.");
  }

  const conversa = await buscarConversaPorId(conversaId);

  if (!conversa) {
    throw new Error("Conversa não encontrada.");
  }

  if (conversa.status === "encerrada") {
    throw new Error(
      "Não é possível responder uma conversa encerrada."
    );
  }

  if (!conversa.email) {
    throw new Error(
      "A conversa não possui um e-mail de destinatário."
    );
  }

  const [resultado] = await db.execute(
    `INSERT INTO mensagens
      (conversa_id, autor, mensagem, email_enviado)
     VALUES (?, 'admin', ?, FALSE)`,
    [conversaId, texto]
  );

  const mensagemId = resultado.insertId;

  await db.execute(
    `UPDATE conversas
     SET atualizado_em = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [conversaId]
  );

  try {
    await enviarEmailResposta(conversa, texto);

    await db.execute(
      `UPDATE mensagens
       SET email_enviado = TRUE,
           email_enviado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [mensagemId]
    );

    await db.execute(
      `UPDATE conversas
       SET status = 'respondida',
           atualizado_em = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [conversaId]
    );

    return {
      id: mensagemId,
      emailEnviado: true,
      mensagem: "Resposta enviada ao e-mail do cliente.",
    };
  } catch (erro) {
    console.error("Erro ao enviar e-mail:", erro);

    return {
      id: mensagemId,
      emailEnviado: false,
      mensagem:
        "A resposta foi salva, mas não foi possível confirmar o envio do e-mail.",
    };
  }
}

export async function atualizarStatus(conversaId, status) {
  const statusPermitidos = [
    "aberta",
    "respondida",
    "encerrada",
  ];

  if (!statusPermitidos.includes(status)) {
    throw new Error("Status inválido.");
  }

  const [resultado] = await db.execute(
    `UPDATE conversas
     SET status = ?,
         atualizado_em = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [status, conversaId]
  );

  return resultado.affectedRows > 0;
}
