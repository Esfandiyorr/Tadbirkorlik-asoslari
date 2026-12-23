'use client';
import { useApp } from './provider';
import { SocialIcon } from './social-icon';
import { t } from '@/lib/i18n';
import { tr } from '@/lib/points';
import { SOCIAL, SOCIALS, type SocialLinks } from '@/lib/site-contacts';
import type { InfoPath } from '@/lib/info-pages';
import type { Lang } from '@/lib/types';

/* 🔗 Saytning pastki qismi: ma'lumot sahifalari havolalari va ijtimoiy tarmoqlar. Hamma joyda bitta: ilovada va
   ochiq sahifalarda (/about, /team, /terms …). Belgilar — faqat administrator kiritgan havolalar
   («Sayt boshqaruvi → Aloqa va jamoa»); kiritilmagani ko'rinmaydi. Yopiq bo'lim (kutubxona) havolasi ham chiqmaydi. */
type Item = { href: string; label: string; page?: InfoPath };

export function SiteFooter({
  lang: own,
  path,
  social: ready,
}: {
  lang?: Lang;
  path?: InfoPath;
  /** ochiq sahifada server darhol beradi — hisob ma'lumoti yuklanishi kutilmaydi */
  social?: SocialLinks;
}) {
  const { data, lang: chosen } = useApp();
  // ochiq sahifada til manzildan (?lang=) keladi, ilovada — foydalanuvchi tanlagani
  const lang = own || chosen,
    app = !path;
  const L = (uz: string, en: string, ru: string, key: string) => tr(lang, uz, en, ru, key);
  const info = (to: InfoPath, label: string): Item => ({
      href: to + '?lang=' + lang,
      label,
      page: to,
    }),
    view = (id: string, label: string): Item => ({ href: (app ? '#' : '/#') + id, label });
  const closed = [...(data?.user?.closed || []), ...(data?.closed || [])];
  // mustaqil rejimda e'lonlar «content» moduli bilan yoqiladi: yopiq bo'lsa havolasi ham chiqmaydi
  const content = !data?.enabledModules || data.enabledModules.includes('content');
  const rows: Item[][] = [
    [
      info('/about', L('Loyiha haqida', 'About the project', 'О проекте', 'footer.about.link')),
      info('/team', L('Bizning jamoa', 'Our team', 'Наша команда', 'footer.team.link')),
      info(
        '/contact',
        L('Biz bilan aloqa', 'Contact us', 'Связаться с нами', 'footer.contact.link'),
      ),
      info('/brand', L('Brend qo‘llanmasi', 'Brand guide', 'Бренд-гайд', 'footer.brand.link')),
    ],
    [
      info('/partners', L('Hamkorlik', 'Partnership', 'Сотрудничество', 'footer.partners.link')),
      info(
        '/terms',
        L('Foydalanish shartlari', 'Terms of use', 'Условия использования', 'footer.terms.link'),
      ),
      info(
        '/privacy',
        L(
          'Maxfiylik siyosati',
          'Privacy policy',
          'Политика конфиденциальности',
          'footer.privacy.link',
        ),
      ),
      info(
        '/delete-account',
        L('Hisobni o‘chirish', 'Delete account', 'Удаление аккаунта', 'footer.delete-account.link'),
      ),
    ],
    [
      ...(content
        ? [
            view(
              'yangiliklar',
              L('So‘nggi yangiliklar', 'Latest news', 'Новости', 'footer.news.link'),
            ),
          ]
        : []),
      view('courses', L('Kurslar', 'Courses', 'Курсы', 'footer.courses.link')),
      ...(closed.includes('library')
        ? []
        : [view('library', L('Kutubxona', 'Library', 'Библиотека', 'footer.library.link'))]),
      view('app', L('Telefon ilovasi', 'Phone app', 'Приложение', 'footer.app.link')),
    ],
  ];
  const links = ready || data?.social || {},
    social = SOCIALS.filter((id) => links[id]);
  return (
    <footer className="site-footer">
      <div className="site-footer-in">
        <nav
          className="site-footer-links"
          aria-label={L(
            'Sayt haqida havolalar',
            'Links about the site',
            'Ссылки о сайте',
            'footer.links.aria',
          )}
        >
          {rows.map((row, i) => (
            <ul key={i}>
              {row.map((x) => (
                <li key={x.href}>
                  <a href={x.href} aria-current={path && x.page === path ? 'page' : undefined}>
                    {x.label}
                  </a>
                </li>
              ))}
            </ul>
          ))}
        </nav>
        {social.length > 0 ? (
          <ul
            className="site-footer-social"
            aria-label={L(
              'Ijtimoiy tarmoqlar',
              'Social networks',
              'Социальные сети',
              'footer.social.aria',
            )}
          >
            {social.map((id) => (
              <li key={id}>
                <a
                  href={links[id]}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={SOCIAL[id].name}
                  title={SOCIAL[id].name}
                >
                  <SocialIcon id={id} />
                </a>
              </li>
            ))}
          </ul>
        ) : (
          app &&
          data?.user?.role === 'admin' &&
          content && (
            <a className="site-footer-hint" href="#admin/contacts">
              {L(
                'Ijtimoiy tarmoqlarni kiritish',
                'Add social links',
                'Добавить соцсети',
                'footer.add-social.link',
              )}
            </a>
          )
        )}
      </div>
      <p className="site-footer-end">
        <span>© {new Date().getFullYear()} Unistay</span>
        <span>{t(lang, 'tagline', 'menu.learn-with-purpose-grow.text')}</span>
      </p>
    </footer>
  );
}
