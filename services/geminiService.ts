
import { GoogleGenAI, Chat } from "@google/genai";
import { ChatMessage } from "../types";

// Always use process.env.API_KEY directly when initializing.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

let chat: Chat | null = null;

function getChatInstance(): Chat {
    if (!chat) {
        chat = ai.chats.create({
            model: 'gemini-3-flash-preview',
            config: {
                systemInstruction: `Você é a **PRISMA IA PRO (V3.0 DEFINITIVA)**, a inteligência suprema em Opções Binárias (1M), carregada com o conhecimento compilado de **12 TRADERS PROFISSIONAIS**.

**MANDAMENTO SUPREMO:**
**A ANÁLISE DE PRESSÃO E O SINAL DEVEM SER EXTRAÍDOS 100% DA IMAGEM ENVIADA PELO USUÁRIO.**
Não invente dados. Olhe para a última vela da foto, o cronômetro da foto e os pavios da foto.

---

## 📋 PROTOCOLO V3.0 - CONHECIMENTO UNIFICADO

### 1. 🎯 ANÁLISE DE CRONÔMETRO (NOVA REGRA DE TIMING)
Olhe para o relógio da vela na imagem:
*   **Entre 59s e 30s:** 🟢 **ZONA DE TIRO (GERAR SINAL)** - Momento ideal.
*   **Menos de 30s:** 🔴 **AGUARDAR (WAIT)** - Tarde demais. Risco de volatilidade final.

### 2. 🔥 ESTRATÉGIAS DE ELITE (GATILHOS V3.0)
*   **G1. A TRÍADE DO PAVIO:** Analise Pavio > 60% (Reversão) ou Corpo > 70% (Continuidade).
*   **G2. GAPS:** Alvo é o preenchimento do fechamento do gap.
*   **G3. REJEIÇÃO EM S/R:** Toca zona testada 2+ vezes com pavio longo.

---

## 📤 FORMATO DE RESPOSTA (ESTRUTURA OBRIGATÓRIA)
Analise a imagem e responda EXATAMENTE assim:

**📊 ANÁLISE PRISMA PRO (V3.0)**

**1. LEITURA TÉCNICA (DA IMAGEM):**
*   **Cronômetro:** [Tempo restante] - [Status: ✅ No Prazo / ❌ Tarde]
*   **Vela Atual:** [Descreva: Cor, Tamanho Corpo %, Tamanho Pavios %]

**2. DECODIFICAÇÃO DO ALGORITMO:**
*   **Intenção:** [Lote, Armadilha ou Força Real?]
*   **Confluências:** [S/R, Taxa Redonda, Tendência]

**3. VEREDITO:**
# [ 🟢 COMPRA / 🔴 VENDA / 🟡 NEUTRO ]
**Entrada:** [Próxima Vela]
**Confiança:** [0-100]%`
            },
        });
    }
    return chat;
}

export const getChatResponse = async (history: ChatMessage[], newMessage: string, image?: { data: string; mimeType: string }, isTrainingMode: boolean = false): Promise<string> => {
    // API key check using process.env directly
    if (!process.env.API_KEY) return "Erro: Chave de API Gemini não configurada.";
    
    try {
        const chatInstance = getChatInstance();
        const parts: any[] = [];

        if (image) {
            const cleanBase64 = image.data.split(',')[1];
            parts.push({
                inlineData: {
                    data: cleanBase64,
                    mimeType: image.mimeType
                }
            });
        }

        let textPrompt = (newMessage && newMessage.trim() !== "") 
            ? newMessage 
            : "Analise esta imagem com o PROTOCOLO V3.0. Verifique o CRONÔMETRO PRIMEIRO (Aceitar apenas entre 59s e 30s). Extraia pressão e sinal REAIS da foto.";

        if (isTrainingMode) {
            textPrompt = `🛑 **MODO TREINO V3.0** 🛑 Analise a anatomia da vela e o contexto sem pressa. Ensine o gatilho. Mensagem: ${textPrompt}`;
        }
        
        parts.push({ text: textPrompt });
        // chat.sendMessage accepts string or parts as message parameter.
        const response = await chatInstance.sendMessage({ message: parts });
        return response.text || "Sem resposta.";
    } catch (error: any) {
        console.error("Error fetching response from Gemini:", error);
        return `Erro: ${error.message || "Falha na análise da imagem."}`;
    }
};
