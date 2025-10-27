import express from "express";
import axios from "axios";
import "dotenv/config";

const app = express();
app.use(express.json());

// Variáveis do .env
const {
  WHATSAPP_TOKEN,
  WHATSAPP_PHONE_NUMBER_ID,
  VERIFY_TOKEN,
  CONTADOR_WAID,
  DP_WAID,
} = process.env;

// Função genérica para enviar mensagem
async function sendMessage(payload) {
  const url = `https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`;
  await axios.post(url, payload, {
    headers: {
      Authorization: `Bearer ${WHATSAPP_TOKEN}`,
      "Content-Type": "application/json",
    },
  });
}

// Verificação do webhook (necessário para Meta)
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    return res.status(200).send(challenge);
  }
  res.sendStatus(403);
});

// Receber mensagens do WhatsApp
app.post("/webhook", async (req, res) => {
  const msg = req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  const from = msg?.from;
  if (!msg || !from) return res.sendStatus(200);

  // Texto recebido
  if (msg.type === "text") {
    const text = msg.text.body.trim().toLowerCase();
    if (text.includes("menu")) {
      await sendMenu(from);
    } else {
      await sendText(from, 'Digite "menu" para ver as opções de atendimento.');
    }
  }

  // Interação com botões/lista
  if (msg.type === "interactive") {
    const id =
      msg.interactive?.button_reply?.id || msg.interactive?.list_reply?.id;
    await handleSelection(from, id);
  }

  res.sendStatus(200);
});

// Envia texto simples
async function sendText(to, body) {
  await sendMessage({
    messaging_product: "whatsapp",
    to,
    type: "text",
    text: { body },
  });
}

// Envia o menu principal
async function sendMenu(to) {
  const payload = {
    messaging_product: "whatsapp",
    to,
    type: "interactive",
    interactive: {
      type: "list",
      header: { type: "text", text: "Atendimento Contábil" },
      body: { text: "Escolha uma das opções abaixo:" },
      footer: { text: "ContiItajaí 📊" },
      action: {
        button: "Ver opções",
        sections: [
          {
            title: "Setores",
            rows: [
              { id: "contador", title: "Falar com o Contador" },
              { id: "dp", title: "Departamento Pessoal" },
              { id: "docs", title: "Documentos e Declarações" },
              { id: "outros", title: "Outros assuntos" },
            ],
          },
        ],
      },
    },
  };
  await sendMessage(payload);
}

// Roteamento das opções
async function handleSelection(to, id) {
  switch (id) {
    case "contador":
      await sendText(
        to,
        "Encaminhando para o contador responsável. Você pode clicar no link abaixo 👇"
      );
      await sendText(to, `https://wa.me/${CONTADOR_WAID}`);
      break;

    case "dp":
      await sendText(
        to,
        "Encaminhando para o departamento pessoal. Clique abaixo 👇"
      );
      await sendText(to, `https://wa.me/${DP_WAID}`);
      break;

    case "docs":
      await sendText(to, "Informe o tipo de documento ou declaração desejada.");
      break;

    default:
      await sendText(
        to,
        "Não entendi sua escolha. Digite 'menu' para ver as opções novamente."
      );
  }
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`✅ Bot rodando na porta ${PORT}`));
