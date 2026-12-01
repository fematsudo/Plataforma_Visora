import { randomInt, randomUUID } from 'node:crypto';
import { pool } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { gerarNomeUsuarioBase } from '../utils/credenciais.js';
import { gerarToken } from '../utils/tokens.js';
import {
  enviarCredenciais,
  enviarEmailRecuperacaoSenha,
  enviarEmailRecuperacaoUsuario,
} from './emailService.js';

const idValido = (valor) => {
  const id = Number(valor);
  if (!Number.isSafeInteger(id) || id <= 0) throw new AppError('ID inválido.', 400);
  return id;
};
const texto = (valor, max, obrigatorio = false) => {
  if (valor === null && !obrigatorio) return null;
  if (typeof valor !== 'string') throw new AppError('Campo de texto inválido.', 400);
  const v = valor.trim();
  if ((obrigatorio && !v) || v.length > max) throw new AppError(`Campo inválido (máximo ${max} caracteres).`, 400);
  return v || null;
};
const validarEmail = (valor) => {
  const email = texto(valor, 100);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new AppError('E-mail inválido.', 400);
  return email;
};
const log = async (db, adminId, acao, entidade, entidadeId, descricao, empresaId = null, anterior = null, novo = null) => {
  await db.execute(
    `INSERT INTO logs_sistema
     (admin_id, empresa_id, acao, entidade, entidade_id, descricao, dados_anteriores, dados_novos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      adminId,
      empresaId,
      acao,
      entidade,
      entidadeId,
      descricao,
      anterior ? JSON.stringify(anterior) : null,
      novo ? JSON.stringify(novo) : null,
    ]
  );
};
const transacao = async (fn) => {
  const db = await pool.getConnection();
  try {
    await db.beginTransaction();
    const result = await fn(db);
    await db.commit();
    return result;
  } catch (e) {
    await db.rollback();
    if (e.code === 'ER_DUP_ENTRY') throw new AppError('E-mail, usuário ou documento já cadastrado.', 409);
    if (e.code === 'ER_ROW_IS_REFERENCED_2') throw new AppError('Existem dados vinculados. Desative em vez de excluir.', 409);
    throw e;
  } finally {
    db.release();
  }
};

function urlBaseFrontend() {
  const bruto = process.env.FRONTEND_URL || 'http://localhost:3000';
  const lista = String(bruto)
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  const httpsUrl = lista.find((item) => item.startsWith('https://'));
  if (httpsUrl) return httpsUrl.replace(/\/+$/, '');

  const naoLocal = lista.find(
    (item) => !item.includes('localhost') && !item.includes('127.0.0.1')
  );
  if (naoLocal) return naoLocal.replace(/\/+$/, '');

  return (lista[0] || 'http://localhost:3000').replace(/\/+$/, '');
}

async function obterOuGerarNomeUsuario(db, usuario) {
  if (usuario.nome_usuario && !String(usuario.nome_usuario).startsWith('pend_')) {
    return usuario.nome_usuario;
  }

  const base = gerarNomeUsuarioBase(usuario.nome_completo).slice(0, 26);
  const simbolos = ['&', '@', '#', '$', '!'];
  const sufixo = `.VSR${String(usuario.id).padStart(4, '0')}`;

  for (let tentativa = 0; tentativa < 100; tentativa++) {
    const candidato = `${base}${randomInt(10, 100)}${simbolos[randomInt(0, simbolos.length)]}${sufixo}`;
    const [existe] = await db.execute(
      'SELECT id FROM usuarios WHERE nome_usuario = ? AND id <> ? LIMIT 1',
      [candidato, usuario.id]
    );
    if (!existe.length) {
      await db.execute('UPDATE usuarios SET nome_usuario = ? WHERE id = ?', [candidato, usuario.id]);
      return candidato;
    }
  }

  return usuario.nome_usuario || `user_${usuario.id}_${randomUUID().slice(0, 6)}`;
}

export async function listarUsuariosAdmin(busca = "") {
  const q = `%${String(busca).trim().slice(0, 100)}%`;

  const [rows] = await pool.execute(
    `SELECT
       u.id,
       u.nome_completo,
       u.nome_usuario,
       u.email,
       u.telefone_usuario,
       u.status_conta,
       u.criado_em,
       COUNT(ue.empresa_id) AS total_empresas,
       SUM(CASE WHEN ue.status_vinculo = 'ativo' THEN 1 ELSE 0 END) AS empresas_ativas,
       SUM(CASE WHEN ue.status_vinculo = 'inativo' THEN 1 ELSE 0 END) AS empresas_inativas,
       GROUP_CONCAT(DISTINCT CASE WHEN ue.status_vinculo = 'ativo' THEN e.razao_social END SEPARATOR ', ') AS nomes_empresas_ativas,
       GROUP_CONCAT(DISTINCT CASE WHEN ue.status_vinculo = 'inativo' THEN e.razao_social END SEPARATOR ', ') AS nomes_empresas_inativas,
       CASE
         WHEN COUNT(ue.empresa_id) = 0 THEN 'sem_vinculo'
         WHEN SUM(CASE WHEN ue.status_vinculo = 'ativo' THEN 1 ELSE 0 END) > 0 THEN 'ativo'
         ELSE 'inativo'
       END AS status_vinculo
     FROM usuarios u
     LEFT JOIN usuario_empresa ue ON ue.usuario_id = u.id
     LEFT JOIN empresas e ON e.id = ue.empresa_id
     WHERE u.nome_completo LIKE ? OR u.email LIKE ? OR u.nome_usuario LIKE ?
     GROUP BY u.id, u.nome_completo, u.nome_usuario, u.email, u.telefone_usuario, u.status_conta, u.criado_em
     ORDER BY u.id DESC
     LIMIT 300`,
    [q, q, q]
  );

  if (!rows.length) return [];

  const usuarioIds = rows.map((u) => u.id);
  const placeholders = usuarioIds.map(() => "?").join(",");

  const [vinculos] = await pool.execute(
    `SELECT
       ue.usuario_id,
       ue.status_vinculo,
       e.id,
       e.razao_social,
       e.documento_identificacao,
       e.email_empresa,
       e.telefone_empresa,
       e.setor_atuacao,
       e.porte_empresa,
       e.regime_tributario,
       e.perfil_risco,
       e.capital_inicial,
       e.status
     FROM usuario_empresa ue
     JOIN empresas e ON e.id = ue.empresa_id
     WHERE ue.usuario_id IN (${placeholders})
     ORDER BY e.id DESC`,
    usuarioIds
  );

  const empresasPorUsuario = new Map();
  for (const v of vinculos) {
    if (!empresasPorUsuario.has(v.usuario_id)) {
      empresasPorUsuario.set(v.usuario_id, []);
    }
    empresasPorUsuario.get(v.usuario_id).push({
      id: v.id,
      razao_social: v.razao_social,
      documento_identificacao: v.documento_identificacao,
      email_empresa: v.email_empresa,
      telefone_empresa: v.telefone_empresa,
      setor_atuacao: v.setor_atuacao,
      porte_empresa: v.porte_empresa,
      regime_tributario: v.regime_tributario,
      perfil_risco: v.perfil_risco,
      capital_inicial: v.capital_inicial,
      status: v.status,
      status_vinculo: v.status_vinculo,
    });
  }

  return rows.map((usuario) => ({
    ...usuario,
    total_empresas: Number(usuario.total_empresas),
    empresas_ativas: Number(usuario.empresas_ativas),
    empresas_inativas: Number(usuario.empresas_inativas),
    empresas: empresasPorUsuario.get(usuario.id) || [],
  }));
}

export async function editarUsuarioAdmin(adminId, usuarioId, dados) {
  const id = idValido(usuarioId);
  const campos = {};
  if (dados.nome_completo !== undefined) campos.nome_completo = texto(dados.nome_completo, 255, true);
  if (dados.nome_usuario !== undefined) campos.nome_usuario = texto(dados.nome_usuario, 100, true);
  if (dados.email !== undefined) campos.email = validarEmail(dados.email);
  if (dados.telefone_usuario !== undefined) campos.telefone_usuario = texto(dados.telefone_usuario, 20);
  if (!Object.keys(campos).length) throw new AppError('Nenhum campo para atualizar.', 400);
  return transacao(async db => {
    const [rows] = await db.execute('SELECT id,nome_completo,nome_usuario,email,telefone_usuario,status_conta FROM usuarios WHERE id=? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Usuário não encontrado.', 404);
    const anterior = rows[0];
    await db.execute(`UPDATE usuarios SET ${Object.keys(campos).map(c => `${c}=?`).join(',')} WHERE id=?`, [...Object.values(campos), id]);
    await log(db, adminId, 'alteracao', 'usuarios', id, 'Editou o cadastro do usuário.', null, anterior, { ...anterior, ...campos });
    return { id, ...campos };
  });
}

export async function mudarStatusUsuarioAdmin(adminId, usuarioId, status) {
  if (!['ativo', 'inativo'].includes(status)) throw new AppError('Status inválido.', 400);
  const id = idValido(usuarioId);
  return transacao(async db => {
    const [rows] = await db.execute('SELECT id,status_conta FROM usuarios WHERE id=? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Usuário não encontrado.', 404);
    await db.execute('UPDATE usuarios SET status_conta=? WHERE id=?', [status, id]);
    await log(db, adminId, 'alteracao', 'usuarios', id, `${status === 'ativo' ? 'Reativou' : 'Desativou'} a conta do usuário.`, null, { status_conta: rows[0].status_conta }, { status_conta: status });
    return { id, status_conta: status };
  });
}

export async function reenviarEmailUsuarioAdmin(adminId, usuarioId, tipoForcado = null) {
  const id = idValido(usuarioId);

  const preparado = await transacao(async (db) => {
    const [usuarios] = await db.execute(
      'SELECT id, nome_completo, nome_usuario, email FROM usuarios WHERE id = ? FOR UPDATE',
      [id]
    );
    if (!usuarios.length) throw new AppError('Usuário não encontrado.', 404);
    const usuario = usuarios[0];

    let acao = tipoForcado;
    if (!acao) {
      const [tokens] = await db.execute(
        'SELECT tipo FROM tokens_usuario WHERE usuario_id = ? ORDER BY id DESC LIMIT 1',
        [id]
      );
      acao = tokens[0]?.tipo || 'recuperacao_usuario';
    }

    const base = urlBaseFrontend();

    if (acao === 'recuperacao_senha') {
      const { token, hash } = gerarToken();
      await db.execute(
        `INSERT INTO tokens_usuario (usuario_id, tipo, token_hash, expira_em)
         VALUES (?, 'recuperacao_senha', ?, DATE_ADD(NOW(), INTERVAL 1 HOUR))`,
        [usuario.id, hash]
      );
      await log(db, adminId, 'alteracao', 'usuarios', usuario.id, 'Reenviou e-mail de recuperação de senha.');
      return {
        acao,
        payload: {
          para: usuario.email,
          nome: usuario.nome_completo,
          linkRecuperacao: `${base}/areapublica_pagina_redefinir_senha?token=${token}`,
        },
      };
    }

    if (acao === 'verificacao_email' || acao === 'contratar_plano') {
      const nomeUsuario = await obterOuGerarNomeUsuario(db, usuario);
      const { token, hash } = gerarToken();
      await db.execute(
        `INSERT INTO tokens_usuario (usuario_id, tipo, token_hash, expira_em)
         VALUES (?, 'verificacao_email', ?, DATE_ADD(NOW(), INTERVAL 48 HOUR))`,
        [usuario.id, hash]
      );
      await log(db, adminId, 'alteracao', 'usuarios', usuario.id, 'Reenviou e-mail de ativação de conta.');
      return {
        acao: 'verificacao_email',
        payload: {
          para: usuario.email,
          nome: usuario.nome_completo,
          nomeUsuario,
          linkAtivacao: `${base}/areapublica_pagina_ativar_conta?token=${token}`,
        },
      };
    }

    const nomeUsuario = await obterOuGerarNomeUsuario(db, usuario);
    await log(db, adminId, 'alteracao', 'usuarios', usuario.id, 'Reenviou e-mail de recuperação de usuário.');
    return {
      acao: 'recuperacao_usuario',
      payload: {
        para: usuario.email,
        nome: usuario.nome_completo,
        nomeUsuario,
      },
    };
  });

  console.log('[DEBUG LINK - adminGestaoService.usuario]', {
    FRONTEND_URL: process.env.FRONTEND_URL,
    acao: preparado.acao,
    payload: preparado.payload,
  });

  if (preparado.acao === 'recuperacao_senha') {
    await enviarEmailRecuperacaoSenha(preparado.payload);
    return { mensagem: 'E-mail de recuperação de senha reenviado com sucesso.' };
  }
  if (preparado.acao === 'verificacao_email') {
    await enviarCredenciais(preparado.payload);
    return { mensagem: 'E-mail de ativação da contratação reenviado com sucesso.' };
  }
  await enviarEmailRecuperacaoUsuario(preparado.payload);
  return { mensagem: 'E-mail de recuperação de usuário reenviado com sucesso.' };
}

export async function excluirUsuarioAdmin(adminId, usuarioId, confirmacao) {
  const id = idValido(usuarioId);

  if (confirmacao !== "EXCLUIR") {
    throw new AppError("Confirmação EXCLUIR obrigatória.", 400);
  }

  return transacao(async (db) => {
    const [usuarios] = await db.execute(
      `SELECT id, nome_completo, nome_usuario, email, status_conta
       FROM usuarios WHERE id = ? FOR UPDATE`,
      [id]
    );
    if (!usuarios.length) throw new AppError("Usuário não encontrado.", 404);
    const usuario = usuarios[0];
    if (usuario.status_conta !== "inativo") {
      throw new AppError("Desative o usuário antes da exclusão permanente.", 409);
    }

    const [conversas] = await db.execute(
      `SELECT 1 FROM conversas WHERE usuario_id = ? LIMIT 1`,
      [id]
    );
    if (conversas.length) {
      throw new AppError("O usuário possui conversas vinculadas. A exclusão foi bloqueada para preservar o histórico.", 409);
    }

    const [resultado] = await db.execute(`DELETE FROM usuarios WHERE id = ?`, [id]);
    if (resultado.affectedRows !== 1) throw new AppError("Não foi possível excluir o usuário.", 409);

    await log(db, adminId, "exclusao", "usuarios", id, `Excluiu permanentemente o usuário #${id} (${usuario.nome_completo}).`, null, {
      id: usuario.id,
      excluido: true,
      nome_usuario: usuario.nome_usuario,
    });

    return {
      sucesso: true,
      mensagem: "Usuário excluído permanentemente com sucesso.",
      id,
      excluido: true,
    };
  });
}

export async function listarEmpresasAdmin(busca = '') {
  const q = `%${String(busca).trim().slice(0, 100)}%`;
  const [rows] = await pool.execute(
    `SELECT e.id,e.razao_social,e.email_empresa,e.telefone_empresa,e.tipo_documento,
            e.documento_identificacao,e.setor_atuacao,e.porte_empresa,e.regime_tributario,e.perfil_risco,
            e.capital_inicial,e.status,e.criado_em,COUNT(ue.usuario_id) AS total_usuarios
     FROM empresas e LEFT JOIN usuario_empresa ue ON ue.empresa_id=e.id
     WHERE e.razao_social LIKE ? OR e.documento_identificacao LIKE ? OR e.email_empresa LIKE ?
     GROUP BY e.id ORDER BY e.id DESC LIMIT 300`,
    [q, q, q]
  );
  return rows;
}

const enums = {
  setor_atuacao: ['Comércio', 'Serviços', 'Indústria', 'Tecnologia', 'Varejo', 'Saúde', 'Outros'],
  porte_empresa: ['Autônomo', 'MEI', 'ME', 'EPP', 'Média', 'Grande'],
  regime_tributario: ['Pessoa Física', 'Simples Nacional', 'Lucro Presumido', 'Lucro Real'],
  perfil_risco: ['Conservador', 'Moderado', 'Arrojado'],
};

export async function editarEmpresaAdmin(adminId, empresaId, dados) {
  const id = idValido(empresaId);
  const campos = {};
  for (const [campo, limite] of Object.entries({ razao_social: 255, email_empresa: 100, telefone_empresa: 20 })) {
    if (dados[campo] === undefined) continue;
    campos[campo] = campo === 'email_empresa' ? validarEmail(dados[campo]) : texto(dados[campo], limite, campo === 'razao_social');
  }
  for (const [campo, opcoes] of Object.entries(enums)) {
    if (dados[campo] === undefined) continue;
    if (!opcoes.includes(dados[campo])) throw new AppError(`Valor inválido para ${campo}.`, 400);
    campos[campo] = dados[campo];
  }
  if (dados.capital_inicial !== undefined) {
    const valor = String(dados.capital_inicial);
    if (!/^\d{1,13}(\.\d{1,2})?$/.test(valor)) throw new AppError('Capital inicial inválido.', 400);
    campos.capital_inicial = valor;
  }
  if (!Object.keys(campos).length) throw new AppError('Nenhum campo para atualizar.', 400);
  return transacao(async db => {
    const [rows] = await db.execute('SELECT id,razao_social,email_empresa,telefone_empresa,setor_atuacao,porte_empresa,regime_tributario,perfil_risco,capital_inicial,status FROM empresas WHERE id=? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Empresa não encontrada.', 404);
    await db.execute(`UPDATE empresas SET ${Object.keys(campos).map(c => `${c}=?`).join(',')} WHERE id=?`, [...Object.values(campos), id]);
    await log(db, adminId, 'alteracao', 'empresas', id, 'Editou os dados cadastrais da empresa.', id, rows[0], { ...rows[0], ...campos });
    return { id, ...campos };
  });
}

export async function mudarStatusEmpresaAdmin(adminId, empresaId, status) {
  if (!['ativa', 'inativa'].includes(status)) throw new AppError('Status inválido.', 400);
  const id = idValido(empresaId);
  return transacao(async db => {
    const [rows] = await db.execute('SELECT id,status FROM empresas WHERE id=? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Empresa não encontrada.', 404);
    await db.execute('UPDATE empresas SET status=? WHERE id=?', [status, id]);
    await log(db, adminId, 'alteracao', 'empresas', id, `${status === 'ativa' ? 'Reativou' : 'Desativou'} a empresa.`, id, { status: rows[0].status }, { status });
    return { id, status };
  });
}

export async function excluirEmpresaAdmin(adminId, empresaId, confirmacao) {
  const id = idValido(empresaId);

  if (confirmacao !== 'EXCLUIR') {
    throw new AppError('Confirmação EXCLUIR obrigatória.', 400);
  }

  return transacao(async (db) => {
    const [empresas] = await db.execute(
      `SELECT id, razao_social, documento_identificacao, status
       FROM empresas WHERE id = ? FOR UPDATE`,
      [id]
    );
    if (!empresas.length) throw new AppError('Empresa não encontrada.', 404);
    const empresa = empresas[0];

    if (empresa.status !== 'inativa') {
      throw new AppError('Desative a empresa antes da exclusão permanente.', 409);
    }

    // Desvincula referências em logs_sistema para não bloquear exclusão ou apagar auditoria histórica
    await db.execute('UPDATE logs_sistema SET empresa_id = NULL WHERE empresa_id = ?', [id]);

    // Remove pagamentos vinculados às assinaturas da empresa (caso não exista ON DELETE CASCADE)
    await db.execute(
      `DELETE pg FROM pagamentos pg
       JOIN assinaturas a ON a.id = pg.assinatura_id
       WHERE a.empresa_id = ?`,
      [id]
    );

    // Remove registros das demais tabelas vinculadas à empresa (se existirem no schema)
    const tabelasVinculadas = [
      'mensagens_conversa',
      'conversas',
      'movimentacoes_bancarias',
      'contas_bancarias',
      'movimentacoes_financeiras',
      'categorias_contabeis',
      'clientes_fornecedores',
      'patrimonios',
      'emprestimos',
      'investimentos',
      'assinaturas',
      'usuario_empresa',
    ];

    for (const tabela of tabelasVinculadas) {
      const [existe] = await db.execute('SHOW TABLES LIKE ?', [tabela]);
      if (!existe.length) continue;

      if (tabela === 'mensagens_conversa') {
        await db.execute(
          `DELETE m FROM mensagens_conversa m
           JOIN conversas c ON c.id = m.conversa_id
           WHERE c.empresa_id = ?`,
          [id]
        );
      } else {
        const [colEmpresa] = await db.execute(`SHOW COLUMNS FROM ${tabela} LIKE 'empresa_id'`);
        if (colEmpresa.length) {
          await db.execute(`DELETE FROM ${tabela} WHERE empresa_id = ?`, [id]);
        }
      }
    }

    const [resultado] = await db.execute('DELETE FROM empresas WHERE id = ?', [id]);
    if (resultado.affectedRows !== 1) throw new AppError('Não foi possível excluir a empresa.', 409);

    await log(
      db,
      adminId,
      'exclusao',
      'empresas',
      id,
      `Excluiu permanentemente a empresa #${id} (${empresa.razao_social}).`,
      null,
      {
        id: empresa.id,
        excluido: true,
        razao_social: empresa.razao_social,
        documento_identificacao: empresa.documento_identificacao,
      }
    );

    return {
      sucesso: true,
      mensagem: 'Empresa excluída permanentemente com sucesso.',
      id,
      excluido: true,
    };
  });
}

export async function listarAssinaturasAdmin() {
  const [rows] = await pool.execute(
    `SELECT a.id,a.empresa_id,e.razao_social AS empresa,p.tipo AS plano,
            a.status,a.valor_contratado,a.data_inicio,a.data_fim,a.criado_em
     FROM assinaturas a JOIN empresas e ON e.id=a.empresa_id JOIN planos p ON p.id=a.plano_id
     ORDER BY a.id DESC LIMIT 300`
  );
  return rows;
}

export async function cancelarAssinaturaAdmin(adminId, assinaturaId) {
  const id = idValido(assinaturaId);
  return transacao(async db => {
    const [rows] = await db.execute('SELECT id,empresa_id,status FROM assinaturas WHERE id=? FOR UPDATE', [id]);
    if (!rows.length) throw new AppError('Assinatura não encontrada.', 404);
    const a = rows[0];
    if (!['ativa', 'pendente'].includes(a.status)) throw new AppError('Assinatura já finalizada.', 409);
    const [trocas] = await db.execute("SELECT id FROM assinaturas WHERE assinatura_anterior_id=? AND status='pendente' FOR UPDATE", [id]);
    if (trocas.length) throw new AppError('Existe troca de plano pendente. Resolva essa cobrança antes de cancelar.', 409);
    const [pagamentos] = await db.execute("SELECT id FROM pagamentos WHERE assinatura_id=? AND status='pendente' LIMIT 1", [id]);
    if (pagamentos.length) throw new AppError('Há pagamento pendente no gateway. Cancele a cobrança no Asaas antes de cancelar a assinatura.', 409);
    await db.execute("UPDATE assinaturas SET status='cancelada',data_fim=CURDATE() WHERE id=?", [id]);
    await log(db, adminId, 'alteracao', 'assinaturas', id, 'Cancelou a assinatura administrativamente.', a.empresa_id, { status: a.status }, { status: 'cancelada' });
    return { id, status: 'cancelada' };
  });
}

export async function reenviarEmailAssinaturaAdmin(adminId, assinaturaId) {
  const id = idValido(assinaturaId);

  const preparado = await transacao(async (db) => {
    const [rows] = await db.execute(
      `SELECT a.id AS assinatura_id, a.empresa_id,
              u.id AS usuario_id, u.nome_completo, u.nome_usuario, u.email
         FROM assinaturas a
         JOIN usuario_empresa ue ON ue.empresa_id = a.empresa_id AND ue.perfil_acesso = 'proprietario'
         JOIN usuarios u ON u.id = ue.usuario_id
        WHERE a.id = ?
        FOR UPDATE`,
      [id]
    );
    if (!rows.length) throw new AppError('Assinatura ou proprietário não encontrado.', 404);
    const c = rows[0];

    const nomeUsuario = await obterOuGerarNomeUsuario(db, {
      id: c.usuario_id,
      nome_completo: c.nome_completo,
      nome_usuario: c.nome_usuario,
    });
    const { token, hash } = gerarToken();

    await db.execute(
      `INSERT INTO tokens_usuario (usuario_id, tipo, token_hash, expira_em)
       VALUES (?, 'verificacao_email', ?, DATE_ADD(NOW(), INTERVAL 48 HOUR))`,
      [c.usuario_id, hash]
    );
    await log(
      db,
      adminId,
      'alteracao',
      'assinaturas',
      c.assinatura_id,
      `Reenviou e-mail de ativação da assinatura #${c.assinatura_id}.`,
      c.empresa_id
    );

    const base = urlBaseFrontend();
    return {
      para: c.email,
      nome: c.nome_completo,
      nomeUsuario,
      linkAtivacao: `${base}/areapublica_pagina_ativar_conta?token=${token}`,
    };
  });

  console.log('[DEBUG LINK - adminGestaoService.assinatura]', {
    FRONTEND_URL: process.env.FRONTEND_URL,
    linkAtivacao: preparado.linkAtivacao,
  });

  await enviarCredenciais(preparado);
  return { mensagem: 'E-mail de contratação/ativação reenviado com sucesso.' };
}

export async function listarPagamentosAdmin() {
  const [rows] = await pool.execute(
    `SELECT pg.id,pg.assinatura_id,pg.tipo_operacao,pg.valor,pg.metodo,pg.status,
            pg.codigo_transacao,pg.gateway_id,pg.pago_em,pg.criado_em,e.razao_social AS empresa
     FROM pagamentos pg JOIN assinaturas a ON a.id=pg.assinatura_id JOIN empresas e ON e.id=a.empresa_id
     ORDER BY pg.id DESC LIMIT 300`
  );
  return rows;
}

export async function listarLogsAdmin() {
  const [rows] = await pool.execute(
    `SELECT id,admin_id,empresa_id,usuario_id,acao,entidade,entidade_id,descricao,criado_em
     FROM logs_sistema WHERE admin_id IS NOT NULL ORDER BY id DESC LIMIT 300`
  );
  return rows;
}
