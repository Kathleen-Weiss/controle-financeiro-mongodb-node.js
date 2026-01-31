import "dotenv/config";
import express from "express";
import mongoose from "mongoose";

const app = express();
app.use(express.json());

// Conectar no MongoDB Atlas
mongoose
    .connect(process.env.MONGODB_URI, { dbName: "Movimentacao" })
    .then(() => console.log("Conectado ao MongoDB"))
    .catch((err) => console.error("Erro na conexão:", err.message));

// Modelo: EntradaSaida (Movimentação)
const entradaSaidaSchema = new mongoose.Schema(
    {
        tipo: { type: String, required: true, enum: ["entrada", "saida"],},
        categoria: { type: String, required: true, trim: true, minlength: 2, },
        data: { type: String, required: true },
        valor: { type: Number, required: true, min: 0.01, },
    },
    { collection: "EntradaSaida", timestamps: true }
);

const EntradaSaida = mongoose.model( "EntradaSaida", entradaSaidaSchema, "EntradaSaida" );

// Rota inicial
app.get("/", (req, res) => res.json({ msg: "API rodando" }));

// Criar movimentação
app.post("/movimentacoes", async (req, res) => {
    try {
        const mov = await EntradaSaida.create(req.body);
        res.status(201).json(mov);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Listar + Filtrar por categoria, datas e tipo
// Exemplo estrutura: /movimentacoes?tipo=saida&categoria=alimentacao&data_ini=2026-01-01T00:00:00Z&data_fim=2026-01-31T23:59:59Z
app.get("/movimentacoes", async (req, res) => {
    try {
        const { tipo, categoria, data_ini, data_fim } = req.query;

        const filter = {};

        if (tipo) filter.tipo = tipo;

        if (categoria) filter.categoria = categoria;

        if (data_ini || data_fim) {
            filter.data = {};
            if (data_ini) filter.data.$gte = data_ini; // string ISO
            if (data_fim) filter.data.$lte = data_fim; // string ISO
        }

        const list = await EntradaSaida.find(filter).sort({ data: -1 });
        res.json(list);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Saldo (entradas - saidas)
app.get("/saldo", async (req, res) => {
    try {
        const agg = await EntradaSaida.aggregate([
        {
            $group: {
            _id: "$tipo",
            total: { $sum: "$valor" },
            },
        },
        ]);

        const entradas = agg.find((x) => x._id === "entrada")?.total ?? 0;
        const saidas = agg.find((x) => x._id === "saida")?.total ?? 0;

        res.json({ entradas, saidas, saldo: entradas - saidas });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Iniciar servidor
app.listen(process.env.PORT, () =>
    console.log(`Servidor rodando em http://localhost:${process.env.PORT}`)
);