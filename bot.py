import os
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update, WebAppInfo
from telegram.ext import Application, CommandHandler, ContextTypes

APP_URL = os.environ.get("MINI_APP_URL", "").strip()
BOT_TOKEN = os.environ.get("BOT_TOKEN", "").strip()

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    if not APP_URL.startswith("https://"):
        await update.effective_message.reply_text("The Mini App is not configured yet. Please try again later.")
        return
    keyboard = [[InlineKeyboardButton("Open FileConverter", web_app=WebAppInfo(url=APP_URL))]]
    await update.effective_message.reply_text(
        "Convert images and merge PDFs privately on your device. Your files are not uploaded to our server.",
        reply_markup=InlineKeyboardMarkup(keyboard),
    )

def main() -> None:
    if not BOT_TOKEN:
        raise RuntimeError("Set BOT_TOKEN in the environment.")
    app = Application.builder().token(BOT_TOKEN).build()
    app.add_handler(CommandHandler("start", start))
    app.run_polling(allowed_updates=Update.ALL_TYPES)

if __name__ == "__main__":
    main()
