import fs from "node:fs/promises";
import path from "node:path";

const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GMAIL_SEND_ENDPOINT =
  "https://gmail.googleapis.com/gmail/v1/users/me/messages/send";

let cachedToken = {
  accessToken: null,
  expiresAt: 0,
};

function obterConfigGmail() {
  const {
    GMAIL_CLIENT_ID,
    GMAIL_CLIENT_SECRET,
    GMAIL_REFRESH_TOKEN,
    EMAIL_FROM,
  } = process.env;

  if (
    !GMAIL_CLIENT_ID ||
    !GMAIL_CLIENT_SECRET ||
    !GMAIL_REFRESH_TOKEN ||
    !EMAIL_FROM
  ) {
    throw new Error(
      "Configurações da Gmail API incompletas. Verifique GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN e EMAIL_FROM."
    );
  }

  return {
    clientId: GMAIL_CLIENT_ID.trim(),
    clientSecret: GMAIL_CLIENT_SECRET.trim(),
    refreshToken: GMAIL_REFRESH_TOKEN.trim(),
    from: EMAIL_FROM.trim(),
  };
}

async function obterAccessToken({ clientId, clientSecret, refreshToken }) {
  const agora = Date.now();
  if (cachedToken.accessToken && agora < cachedToken.expiresAt - 30000) {
    return cachedToken.accessToken;
  }

  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const resposta = await fetch(TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params.toString(),
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok || !dados.access_token) {
    throw new Error(
      `Falha ao renovar token OAuth2 do Google: ${dados.error_description || dados.error || resposta.status}`
    );
  }

  cachedToken = {
    accessToken: dados.access_token,
    expiresAt: agora + (Number(dados.expires_in) || 3600) * 1000,
  };

  return cachedToken.accessToken;
}

function escaparHTML(valor = "") {
  return String(valor).replace(/[&<>"']/g, (caractere) => {
    switch (caractere) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return caractere;
    }
  });
}

function resolverUrlFrontendProd() {
  if (!process.env.FRONTEND_URL) return "";

  const lista = String(process.env.FRONTEND_URL)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const httpsUrl = lista.find((item) => item.startsWith("https://"));
  if (httpsUrl) return httpsUrl.replace(/\/+$/, "");

  const naoLocal = lista.find(
    (item) => !item.includes("localhost") && !item.includes("127.0.0.1")
  );
  if (naoLocal) return naoLocal.replace(/\/+$/, "");

  return (lista[0] || "").replace(/\/+$/, "");
}

function normalizarLinkSeguro(linkOuListaUrls, caminhoPadrao = "") {
  if (!linkOuListaUrls) {
    throw new Error("Link de redirecionamento não informado.");
  }

  const primeiraParte = String(linkOuListaUrls).split(",")[0].trim();
  if (!primeiraParte) {
    throw new Error("URL base do link inválida.");
  }

  const frontendProd = resolverUrlFrontendProd();

  let url;

  if (
    primeiraParte.startsWith("http://") ||
    primeiraParte.startsWith("https://")
  ) {
    url = new URL(primeiraParte);

    if (
      frontendProd &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    ) {
      const baseProd = new URL(frontendProd);
      url.protocol = baseProd.protocol;
      url.username = "";
      url.password = "";
      url.hostname = baseProd.hostname;
      url.port = baseProd.port;
    }

    if (caminhoPadrao && (!url.pathname || url.pathname === "/")) {
      url.pathname = caminhoPadrao;
    }
  } else {
    const baseLimpa = (frontendProd || primeiraParte).replace(/\/+$/, "");
    const caminhoLimpo = primeiraParte.startsWith("/")
      ? primeiraParte
      : caminhoPadrao
        ? `/${String(caminhoPadrao).replace(/^\/+/, "")}`
        : `/${primeiraParte.replace(/^\/+/, "")}`;
    url = new URL(`${baseLimpa}${caminhoLimpo}`);
  }

  if (url.protocol !== "https:" && url.hostname !== "localhost") {
    throw new Error("O link precisa utilizar HTTPS.");
  }

  return url;
}

function quebrarEmLinhas76(base64) {
  return base64.replace(/.{1,76}/g, "$&\r\n").trimEnd();
}

function codificarBase64Url(strOuBuffer) {
  const buf = Buffer.isBuffer(strOuBuffer)
    ? strOuBuffer
    : Buffer.from(strOuBuffer, "utf8");

  return buf
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function codificarAssuntoMime(assunto) {
  return `=?UTF-8?B?${Buffer.from(assunto, "utf8").toString("base64")}?=`;
}

async function montarMensagemMime({ from, to, subject, text, html }) {
  const logoPath = path.join(
    process.cwd(),
    "src",
    "assets",
    "logo_horizontal_lightmode.png"
  );

  let logoBase64 = null;
  try {
    const arquivoLogo = await fs.readFile(logoPath);
    logoBase64 = quebrarEmLinhas76(arquivoLogo.toString("base64"));
  } catch {
    logoBase64 = null;
  }

  const boundaryMixed = `visora_mixed_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  const boundaryAlt = `visora_alt_${Date.now()}_${Math.random().toString(16).slice(2)}`;

  const cabecalhos = [
    `From: ${from}`,
    `To: ${to}`,
    `Subject: ${codificarAssuntoMime(subject)}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/related; boundary="${boundaryMixed}"`,
  ].join("\r\n");

  const corpoAlternativo = [
    `--${boundaryAlt}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    quebrarEmLinhas76(Buffer.from(text, "utf8").toString("base64")),
    `--${boundaryAlt}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    quebrarEmLinhas76(Buffer.from(html, "utf8").toString("base64")),
    `--${boundaryAlt}--`,
  ].join("\r\n");

  const partes = [
    cabecalhos,
    "",
    `--${boundaryMixed}`,
    `Content-Type: multipart/alternative; boundary="${boundaryAlt}"`,
    "",
    corpoAlternativo,
  ];

  if (logoBase64) {
    partes.push(
      `--${boundaryMixed}`,
      'Content-Type: image/png; name="logo_horizontal_lightmode.png"',
      "Content-Transfer-Encoding: base64",
      "Content-ID: <logo-visora>",
      'Content-Disposition: inline; filename="logo_horizontal_lightmode.png"',
      "",
      logoBase64
    );
  }

  partes.push(`--${boundaryMixed}--`);

  return partes.join("\r\n");
}

async function enviarViaGmailApi({ para, assunto, texto, html }) {
  const config = obterConfigGmail();
  const accessToken = await obterAccessToken(config);

  console.log("[email] iniciando envio via Gmail API para:", para);

  const mimeRaw = await montarMensagemMime({
    from: config.from,
    to: para,
    subject: assunto,
    text: texto,
    html,
  });

  const resposta = await fetch(GMAIL_SEND_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      raw: codificarBase64Url(mimeRaw),
    }),
  });

  const dados = await resposta.json().catch(() => ({}));

  if (!resposta.ok) {
    throw new Error(
      `Erro na Gmail API (${resposta.status}): ${dados?.error?.message || "Falha ao enviar e-mail."}`
    );
  }

  console.log("[email] enviado com sucesso via Gmail API:", dados.id);

  return {
    messageId: dados.id,
  };
}

export async function enviarCredenciais({
  para,
  nome,
  nomeUsuario,
  linkAtivacao,
}) {
  if (!para || !nome || !nomeUsuario || !linkAtivacao) {
    throw new Error(
      "Informe o destinatário, o nome, o usuário e o link de ativação."
    );
  }

  const url = normalizarLinkSeguro(
    linkAtivacao,
    "/areapublica_pagina_ativar_conta"
  );

  console.log("[DEBUG LINK - emailService.enviarCredenciais]", {
    FRONTEND_URL: process.env.FRONTEND_URL,
    linkRecebido: linkAtivacao,
    linkFinal: url.toString(),
  });

  const nomeSeguro = escaparHTML(nome);
  const linkSeguro = escaparHTML(url.toString());
  const assunto = "Sua conta está pronta para ativação | Visora";

  const texto = [
    `Olá, ${nome}!`,
    "",
    "Sua contratação foi confirmada e sua conta na Visora está pronta para ativação.",
    "",
    "Acesse o link abaixo para ativar sua conta e consultar suas credenciais de acesso, geradas automaticamente pela Visora.",
    "",
    url.toString(),
    "",
    "Após a ativação, salve seu nome de usuário e sua senha em um local seguro.",
    "",
    "Por segurança, não compartilhe seu link de ativação.",
    "Se você não reconhece esta solicitação, entre em contato com o suporte da Visora.",
    "",
    "Atenciosamente,",
    "Equipe Visora",
  ].join("\n");

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Ative sua conta na Visora</title>
      </head>
      <body style="margin:0;padding:0;background-color:#F2F2F2;font-family:Arial,Helvetica,sans-serif;color:#273B31;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F2F2;padding:32px 12px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="background-color:#FFFFFF;padding:28px 32px;text-align:center;">
                    <img
                      src="cid:logo-visora"
                      alt="Visora"
                      width="380"
                      style="display:block;width:100%;max-width:380px;height:auto;margin:0 auto;"
                    />
                    <p style="margin:12px 0 0;color:#526456;font-size:14px;">
                      Gestão inteligente para sua empresa
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:36px 32px;">
                    <h2 style="margin:0 0 20px;font-size:22px;color:#273B31;">
                      Bem-vindo(a) à Visora!
                    </h2>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 16px;">
                      Olá, <strong>${nomeSeguro}</strong>!
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 20px;">
                      Sua contratação foi confirmada! Estamos muito felizes em ter você conosco.
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 24px;">
                      Para concluir seu cadastro, acesse o botão abaixo. A Visora irá gerar automaticamente seu nome de usuário e sua senha de acesso.
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px;">
                      <tr>
                        <td align="center" bgcolor="#588157" style="border-radius:8px;">
                          <a
                            href="${linkSeguro}"
                            style="display:inline-block;padding:15px 28px;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:bold;"
                          >
                            Ativar minha conta
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin:0 0 12px;">
                      Após a ativação, suas credenciais serão apresentadas na tela. Salve essas informações em um local seguro.
                    </p>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin:0 0 12px;">
                      Por segurança, não compartilhe seu link de ativação. Ele possui validade de 48 horas e só pode ser utilizado uma vez.
                    </p>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin:0;">
                      Se você não reconhece esta solicitação, entre em contato com o suporte da Visora.
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:28px 0 0;">
                      Atenciosamente,<br />
                      <strong>Equipe Visora</strong>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background-color:#F2F2F2;padding:20px 32px;text-align:center;">
                    <p style="font-size:12px;line-height:1.6;color:#626B64;margin:0;">
                      Esta é uma mensagem automática. Por favor, não responda diretamente a este e-mail.
                    </p>
                    <p style="font-size:12px;color:#626B64;margin:8px 0 0;">
                      © ${new Date().getFullYear()} Visora. Todos os direitos reservados.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return enviarViaGmailApi({ para, assunto, texto, html });
}

export async function enviarEmailRecuperacaoSenha({
  para,
  nome,
  linkRecuperacao,
}) {
  if (!para || !nome || !linkRecuperacao) {
    throw new Error(
      "Informe o destinatário, o nome e o link de recuperação."
    );
  }

  const url = normalizarLinkSeguro(linkRecuperacao);
  const nomeSeguro = escaparHTML(nome);
  const linkSeguro = escaparHTML(url.toString());
  const assunto = "Recuperação de Senha | Visora";

  const texto = [
    `Olá, ${nome}!`,
    "",
    "Recebemos uma solicitação para redefinir a senha da sua conta na Visora.",
    "",
    "Acesse o link abaixo para criar uma nova senha:",
    "",
    url.toString(),
    "",
    "Este link é válido por 1 hora.",
    "Se você não solicitou a redefinição, pode ignorar este e-mail com segurança. Sua senha não será alterada.",
    "",
    "Atenciosamente,",
    "Equipe Visora",
  ].join("\n");

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Recuperação de Senha Visora</title>
      </head>
      <body style="margin:0;padding:0;background-color:#F2F2F2;font-family:Arial,Helvetica,sans-serif;color:#273B31;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F2F2;padding:32px 12px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="background-color:#FFFFFF;padding:28px 32px;text-align:center;">
                    <img
                      src="cid:logo-visora"
                      alt="Visora"
                      width="380"
                      style="display:block;width:100%;max-width:380px;height:auto;margin:0 auto;"
                    />
                  </td>
                </tr>
                <tr>
                  <td style="padding:36px 32px;">
                    <h2 style="margin:0 0 20px;font-size:22px;color:#273B31;">
                      Recuperação de Senha
                    </h2>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 16px;">
                      Olá, <strong>${nomeSeguro}</strong>!
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 24px;">
                      Recebemos uma solicitação para redefinir a senha da sua conta. Clique no botão abaixo para criar uma nova senha:
                    </p>
                    <table role="presentation" cellspacing="0" cellpadding="0" style="margin:0 auto 24px;">
                      <tr>
                        <td align="center" bgcolor="#588157" style="border-radius:8px;">
                          <a
                            href="${linkSeguro}"
                            style="display:inline-block;padding:15px 28px;color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:bold;"
                          >
                            Redefinir minha senha
                          </a>
                        </td>
                      </tr>
                    </table>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin:0 0 12px;">
                      Este link é válido por <strong>1 hora</strong>.
                    </p>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin:0;">
                      Se você não solicitou a redefinição de senha, por favor, ignore este e-mail. Nenhuma alteração será feita na sua conta.
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:28px 0 0;">
                      Atenciosamente,<br />
                      <strong>Equipe Visora</strong>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background-color:#F2F2F2;padding:20px 32px;text-align:center;">
                    <p style="font-size:12px;line-height:1.6;color:#626B64;margin:0;">
                      Esta é uma mensagem automática. Por favor, não responda diretamente a este e-mail.
                    </p>
                    <p style="font-size:12px;color:#626B64;margin:8px 0 0;">
                      © ${new Date().getFullYear()} Visora. Todos os direitos reservados.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return enviarViaGmailApi({ para, assunto, texto, html });
}

export async function enviarEmailRecuperacaoUsuario({
  para,
  nome,
  nomeUsuario,
}) {
  if (!para || !nome || !nomeUsuario) {
    throw new Error(
      "Informe o destinatário, o nome e o usuário."
    );
  }

  const nomeSeguro = escaparHTML(nome);
  const usuarioSeguro = escaparHTML(nomeUsuario);
  const assunto = "Recuperação de Usuário | Visora";

  const texto = [
    `Olá, ${nome}!`,
    "",
    "Recebemos uma solicitação para recuperar seu nome de usuário da Visora.",
    "",
    `Seu nome de usuário é: ${nomeUsuario}`,
    "",
    "Você já pode acessar sua conta utilizando seu nome de usuário ou e-mail e sua senha.",
    "",
    "Se você não solicitou esta informação, pode ignorar esta mensagem.",
    "",
    "Atenciosamente,",
    "Equipe Visora",
  ].join("\n");

  const html = `
    <!DOCTYPE html>
    <html lang="pt-BR">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>Recuperação de Usuário | Visora</title>
      </head>
      <body style="margin:0;padding:0;background-color:#F2F2F2;font-family:Arial,Helvetica,sans-serif;color:#273B31;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F2F2F2;padding:32px 12px;">
          <tr>
            <td align="center">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background-color:#FFFFFF;border-radius:12px;overflow:hidden;">
                <tr>
                  <td style="padding:28px 32px;text-align:center;">
                    <img
                      src="cid:logo-visora"
                      alt="Visora"
                      width="380"
                      style="display:block;width:100%;max-width:380px;height:auto;margin:0 auto;"
                    />
                  </td>
                </tr>
                <tr>
                  <td style="padding:36px 32px;">
                    <h2 style="margin:0 0 20px;font-size:22px;color:#273B31;">
                      Recuperação de Usuário
                    </h2>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 16px;">
                      Olá, <strong>${nomeSeguro}</strong>!
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin:0 0 24px;">
                      Recebemos uma solicitação para recuperar seu nome de usuário da Visora.
                    </p>
                    <p style="font-size:14px;color:#626B64;text-align:center;">
                      Seu nome de usuário é:
                    </p>
                    <div style="padding:18px;margin:12px 0 24px;border-radius:8px;background-color:#F2F6F0;border:1px solid #DAD7CD;text-align:center;">
                      <strong style="font-size:22px;color:#344E41;overflow-wrap:anywhere;">
                        ${usuarioSeguro}
                      </strong>
                    </div>
                    <p style="font-size:14px;line-height:1.7;color:#626B64;">
                      Agora você pode acessar sua conta utilizando seu nome de usuário ou e-mail e sua senha.
                    </p>
                    <p style="font-size:13px;line-height:1.7;color:#626B64;margin-top:24px;">
                      Se você não solicitou esta informação, pode ignorar este e-mail.
                    </p>
                    <p style="font-size:15px;line-height:1.7;margin-top:28px;">
                      Atenciosamente,<br />
                      <strong>Equipe Visora</strong>
                    </p>
                  </td>
                </tr>
                <tr>
                  <td style="background-color:#F2F2F2;padding:20px 32px;text-align:center;">
                    <p style="font-size:12px;line-height:1.6;color:#626B64;margin:0;">
                      Esta é uma mensagem automática. Por favor, não responda diretamente a este e-mail.
                    </p>
                    <p style="font-size:12px;color:#626B64;margin:8px 0 0;">
                      © ${new Date().getFullYear()} Visora. Todos os direitos reservados.
                    </p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>
  `;

  return enviarViaGmailApi({ para, assunto, texto, html });
}
