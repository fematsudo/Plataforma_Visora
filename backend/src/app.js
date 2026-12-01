import cors from "cors";
import express from "express";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { pool } from "./config/database.js";

import { errorHandler } from "./middlewares/errorHandler.js";
import healthRoutes from "./routes/healthRoutes.js";

import planosRoutes from "./routes/planosRoutes.js";
import contratacaoRoutes from "./routes/contratacaoRoutes.js";
import contasRoutes from "./routes/contasRoutes.js";
import webhookRoutes from "./routes/webhookRoutes.js";
import conversasRoutes from "./routes/conversasRoutes.js";
import assinaturasRoutes from "./routes/assinaturasRoutes.js";
import equipeRoutes from "./routes/equipeRoutes.js";
import informacoesContabeisRoutes from "./routes/informacoesContabeisRoutes.js";
import movimentacoesBancariasRoutes from "./routes/movimentacoesBancariasRoutes.js";
import patrimonioRoutes from "./routes/patrimonioRoutes.js";
import emprestimosRoutes from "./routes/emprestimosRoutes.js";
import investimentosRoutes from "./routes/investimentosRoutes.js";
import analisesRoutes from "./routes/analisesRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import iaRotas from "./routes/iaRotas.js";
import auditoriaRotas from "./routes/auditoriaRotas.js";
import auditoriaChatRoutes from "./routes/auditoriaChatRoutes.js";
import empresasRoutes from "./routes/empresasRoutes.js";

const app = express();
app.set("trust proxy", 1);

const origensPermitidas = (
  process.env.FRONTEND_URL || "http://localhost:3000"
)
  .split(",")
  .map((origem) => origem.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || origensPermitidas.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Origem não permitida pelo CORS"));
    },
  })
);
app.use(express.json());

app.get("/", (request, response) => {
  response.json({
    message: "API do projeto base",
  });
});

// TEMPORÁRIO: investigar status real na tabela assinaturas
(async () => {
  try {
    const [rows] = await pool.query(
      "SELECT * FROM assinaturas ORDER BY id DESC"
    );
    console.log("[DEBUG ASSINATURAS]", JSON.stringify(rows));
  } catch (err) {
    console.error("[DEBUG ASSINATURAS ERRO]", err.message);
  }
})();

const limitarRecuperacaoCredenciais = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,

  message: {
    sucesso: false,
    mensagem:
      "Muitas solicitações. Aguarde 15 minutos e tente novamente.",
  },
});

app.use(
  "/api/contas/esqueceu-usuario",
  limitarRecuperacaoCredenciais
);

app.use(
  "/api/contas/esqueceu-senha",
  limitarRecuperacaoCredenciais
);

app.use(
  "/api/contas/redefinir-senha",
  limitarRecuperacaoCredenciais
);

app.use("/api/contas", contasRoutes);

app.use("/api/health", healthRoutes);
app.use("/api/planos", planosRoutes);
app.use("/api/contratacoes", contratacaoRoutes);
app.use("/api/webhooks", webhookRoutes);
app.use("/api/conversas", conversasRoutes);
app.use("/api/assinaturas", assinaturasRoutes);
app.use("/api/equipe", equipeRoutes);
app.use("/api/informacoes-contabeis", informacoesContabeisRoutes);
app.use("/api/movimentacoes-bancarias", movimentacoesBancariasRoutes);
app.use("/api/patrimonio", patrimonioRoutes);
app.use("/api/emprestimos", emprestimosRoutes);
app.use("/api/investimentos", investimentosRoutes);
app.use("/api/analises", analisesRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", iaRotas);
app.use("/api", auditoriaRotas);
app.use("/api/auditoria", auditoriaChatRoutes);
app.use("/api/empresas", empresasRoutes);

app.use(errorHandler);

export default app;
