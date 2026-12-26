/* Faqat sinov serveri uchun (playwright.config.ts → NODE_OPTIONS). Node bo'sh turgan ulanishni 5 soniyada yopadi. Sinov
   so'rovi aynan shu lahzaga to'g'ri kelsa, server javob bermay uziladi (ECONNRESET) va aloqasi yo'q sinov yiqiladi.
   Brauzer bunday so'rovni o'zi takrorlaydi, sinovning page.request'i esa yo'q. */
const { Server } = require('node:http');
const listen = Server.prototype.listen;
Server.prototype.listen = function (...args) {
  this.keepAliveTimeout = 120_000;
  return listen.apply(this, args);
};
