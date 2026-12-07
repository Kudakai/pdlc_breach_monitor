require('dotenv').config()
const token = process.env.BOT_TOKEN;
const TelegramBot = require('node-telegram-bot-api')

const sessions = []

async function getJiraData(board, days) {

    return `PDLC Breach Report 🔍

Board: ${board}
Period: Last ${days} day(s)
Total breaches: 4

1. ${board}-101 — Story without parent Feature.
2. ${board}-205 — Story linked to a Released Feature.
3. ${board}-307 — Sub-task created after parent completion.
4. ${board}-412 — Status changed after Done.`;
}

const bot = new TelegramBot(token, {
    polling: true
});

bot.onText(/^\/start$/, (msg) => {
    if (sessions.some(session => session.chatId === msg.chat.id)) {
        bot.sendMessage(msg.chat.id, "You already have active session");
        return;
    }   
    
    sessions.push({
        chatId:  msg.chat.id,
        state: "Asked for board name",
        stage: 0
    })

    
    bot.sendMessage(msg.chat.id, "Welcome to PDLC Breach Monitor!\n\n" +
        "This bot helps you identify PDLC process violations in Jira.\n\n" +
        "Please enter your board key:");
});


bot.on('message', (msg) => {
    if(msg.text === `/start`){
        return
    }
    if(!sessions.some(session => session.chatId === msg.chat.id)){
            bot.sendMessage(msg.chat.id, "You need to start bot by typing /start")
    } else if(sessions.some(session => session.chatId === msg.chat.id && session.stage === 1)) {
        bot.sendMessage(msg.chat.id, "Select valid timeframe from menu")
    }else if(sessions.some(session => session.chatId === msg.chat.id && session.stage === 0)){
        const session = sessions.find(s => s.chatId === msg.chat.id);
        session.stage = 1
        session.state = "Asked for a time frame"
        bot.sendMessage(msg.chat.id, "Project key was received")
        session.board = msg.text
        bot.sendMessage(msg.chat.id, "Select time frame:", {
            reply_markup: {
        inline_keyboard: [
            [
                { text: "1 day", callback_data: "1" },
                { text: "3 days", callback_data: "3" },
                { text: "7 days", callback_data: "7" }
            ]
        ]
    }
});

    }

})

bot.on('callback_query', async (query) => {

    const chatId = query.message.chat.id;
    const days = Number(query.data);

    await bot.answerCallbackQuery(query.id);

    const session = sessions.find(s => s.chatId === chatId);

    if (!session) return;

    if (session.stage === 1) {

        session.days = days;
        session.stage = 2;
        session.state = "Ready for analysis";

        console.log(sessions);

        bot.sendMessage(chatId, `Selected period: ${days} day(s)`);
    }

       const report = await getJiraData(session.board, session.days);
       await bot.sendMessage(chatId, report);
    
});

bot.onText(/^\/end$/, (msg) => {

    const index = sessions.findIndex(
        s => s.chatId === msg.chat.id
    );

    if (index === -1) {
        bot.sendMessage(msg.chat.id, "You have no active session.");
        return;
    }

    sessions.splice(index, 1);

    bot.sendMessage(msg.chat.id, "Session ended successfully.");

    console.log(sessions);
});
