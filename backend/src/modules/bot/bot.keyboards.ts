import { InlineKeyboard } from 'grammy';

export const mainMenu = (): InlineKeyboard =>
  new InlineKeyboard()
    .text('📝 E‘lon berish', 'create')
    .text('🚗 Mening e‘lonlarim', 'my')
    .row()
    .text('🔍 Qidiruv', 'search')
    .text('ℹ️ Yordam', 'help');

export const cancelKeyboard = (): InlineKeyboard => new InlineKeyboard().text('❌ Bekor qilish', 'cancel');

export const paidKeyboard = (paymentId: string): InlineKeyboard =>
  new InlineKeyboard().text('✅ To‘ladim', `paid:${paymentId}`).row().text('❌ Bekor qilish', 'cancel');

export const backToMenu = (): InlineKeyboard => new InlineKeyboard().text('⬅️ Asosiy menyu', 'menu');
