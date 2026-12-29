/**
 * Emoji offered in the discussion composer. Kept to widely supported ones, so older phones do not show empty boxes.
 * ❌ carries U+FE0F because IBM Plex Sans has its own plain glyph for it.
 */
export const emojiGroups = [
  { id: 'wajah', label: 'Wajah', icon: '😀', emoji: '😀 😃 😄 😁 😆 😅 😂 🤣 🥲 😊 😇 🙂 🙃 😉 😌 😍 🥰 😘 😋 😛 😜 🤪 🤨 🧐 🤓 😎 🥳 😏 😒 😞 😔 😟 😕 🙁 😣 😖 😫 😩 🥺 😢 😭 😤 😠 😡 🤬 🤯 😳 🥵 🥶 😱 😨 😰 😥 😓 🤗 🤔 🤭 🤫 🤥 😶 😐 😑 😬 🙄 😮 😲 🥱 😴 🤐 🤢 🤮 🤧 😷 🤒 🤕 🤑 🤡 👻 💀 🤖' },
  { id: 'gestur', label: 'Gestur dan orang', icon: '👍', emoji: '👍 👎 👌 ✌️ 🤞 🤟 🤘 🤙 👈 👉 👆 👇 ☝️ ✋ 👋 👏 🙌 🤝 🙏 💪 ✊ 👊 🤲 ✍️ 👀 🧠 🤦 🤷 🙋 🙇 💁 🙅 🙆 🕵️ 👮 👨‍💻 👩‍💻 👥' },
  { id: 'hati', label: 'Hati dan perayaan', icon: '❤️', emoji: '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💔 💕 💖 💯 ✨ ⭐ 🌟 🔥 💥 🎉 🎊 🎁 🏆 🌹 🌸 ☀️ 🌙 🌈 ☕' },
  { id: 'benda', label: 'Uang dan benda', icon: '💰', emoji: '💰 💸 💵 💳 🏦 🧾 🛒 🛍️ 📦 🚚 🛵 🚗 ✈️ 🎫 🏠 📱 💻 📞 📷 🎥 📧 💬 📢 🔔 📌 📎 📝 📄 📅 ⏰ ⏳ 🔍 🔗 🔑 🔒 🛡️ 🎣 🎭' },
  { id: 'simbol', label: 'Simbol', icon: '✅', emoji: '✅ ❌️ ❗ ❓ ⚠️ 🚨 🚫 ⛔ 🛑 ➕ ➖ ➡️ ⬅️ ⬆️ ⬇️ 🔄 🆗 🆕 🔴 🟠 🟡 🟢 🔵 ⚫ ⚪' },
].map(group => ({ ...group, emoji: group.emoji.split(' ') }));

/** Puts a just-used emoji first, without duplicates, limited to two rows of the picker. */
export const withRecent = (recent: string[], emoji: string) => [emoji, ...recent.filter(item => item !== emoji)].slice(0, 16);
