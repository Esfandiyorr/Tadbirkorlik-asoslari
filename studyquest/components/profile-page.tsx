'use client';
import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, LogOut } from 'lucide-react';
import { useApp } from './provider';
import { achievementsOf } from './achievements';
import { navigate } from './nav';
import { courseTotals, durationText, num, tr } from '@/lib/points';
import { NativeSurface } from './native-surface';
import { ChangePassword } from './change-password';
import { SubscriberMark, usePremium } from './premium';
import { PremiumCard } from './premium-offer';
import { AccountDelete } from './account-delete';
import { PushToggle } from './push-toggle';
import { NotificationPreferences } from './notification-preferences';
import { GoogleLinkCard } from './google-link-card';
import { StandaloneSecurity } from './standalone-account';
import { LegacyHistory } from './standalone-legacy';
import { SkinSettings } from './skin-settings';
import { MenuPlaceSettings } from './menu-place';
import { Button } from './ui/button';
import { t, roleLabel } from '@/lib/i18n';
import { Emo } from './emo';

/** back — kabinet ichidagi «Sozlamalar» (#profile/sozlamalar): tepada kabinetga qaytish havolasi. */
export function Profile({ back = false }: { back?: boolean }) {
  const { data, lang, call, toast, legacy, setLogin, logout, standalone } = useApp(),
    u = data?.user,
    [name, setName] = useState(u?.name || legacy?.name || ''),
    [visible, setVisible] = useState(u?.leaderboardVisible !== false),
    [advanced, setAdvanced] = useState(false);
  const subscription = usePremium();
  const premium = subscription.premium?.state;
  const totals = courseTotals(data!),
    awards = achievementsOf(data!),
    earned = awards.filter((a) => a.value >= a.goal).length,
    group = u?.learnerType === 'independent' ? '' : u?.classId || legacy?.group || '',
    shown = u?.name || legacy?.name || name,
    initials = shown
      .split(' ')
      .map((x) => x[0])
      .slice(0, 2)
      .join('');
  return (
    <>
      <div className="page-heading">
        <div>
          {back ? (
            <a className="cb-back" href="#profile">
              <ArrowLeft size={16} aria-hidden="true" />{' '}
              {tr(lang, 'Kabinet', 'Account', 'Кабинет', 'cabinet.account.label')}
            </a>
          ) : (
            <span className="eyebrow">
              {tr(lang, 'SHAXSIY SAHIFA', 'YOUR SPACE', 'ЛИЧНЫЙ КАБИНЕТ', 'cabinet.space.text')}
            </span>
          )}
          <h1>
            {back
              ? tr(lang, 'Sozlamalar', 'Settings', 'Настройки', 'cabinet.settings.title')
              : t(lang, 'profile', 'cabinet.profile.title')}
          </h1>
        </div>
        <Button variant="outline" onClick={logout}>
          <LogOut size={16} />
          {t(lang, 'logout', 'cabinet.log-out.button')}
        </Button>
      </div>
      <section className="profile-hero">
        <div className="profile-hero-id">
          <div className="profile-avatar">{initials}</div>
          <div>
            <h2>
              {shown}
              {premium?.active && !premium.staff && <SubscriberMark />}
            </h2>
            <p>
              {roleLabel(lang, u?.role || 'student', u?.learnerType, data?.mode)}
              {group ? ' · ' + group : ''}
            </p>
            <small>ID: {u?.id || legacy?.id}</small>
          </div>
        </div>
        {u?.readingHistory && !back && (
          <div className="profile-hero-stats">
            <div>
              <span>
                <Emo e="🏅" />
              </span>
              <b>{num(u.academicPoints ?? totals.points)}</b>
              <small>
                {tr(lang, 'Umumiy ball', 'Total points', 'Общий балл', 'cabinet.total-points.text')}
              </small>
            </div>
            <div>
              <span>
                <Emo e="📖" />
              </span>
              <b>
                {totals.read}/{totals.lessons}
              </b>
              <small>
                {tr(
                  lang,
                  'O‘qilgan mavzular',
                  'Topics read',
                  'Прочитано тем',
                  'cabinet.topics-read.text',
                )}
              </small>
            </div>
            <div>
              <span>
                <Emo e="⏱️" />
              </span>
              <b>{durationText(totals.seconds, lang)}</b>
              <small>
                {tr(
                  lang,
                  'O‘qish vaqti',
                  'Reading time',
                  'Время чтения',
                  'cabinet.reading-time.text',
                )}
              </small>
            </div>
            <button onClick={() => navigate('badges')}>
              <span>
                <Emo e="🏆" />
              </span>
              <b>
                {earned}/{awards.length}
              </b>
              <small>{t(lang, 'badges', 'cabinet.achievements.text')}</small>
            </button>
          </div>
        )}
      </section>
      {/* Profilda faqat asosiy ma'lumotlar: shaxsiy ma'lumotlar, parol, bildirishnomalar, hisob.
          Mavzular bo'yicha ballar kurs sahifasidagi mavzu kartochkalarida ko'rinadi. */}
      <div className="profile-layout is-basic">
        <div className="profile-side">
          <section className="panel profile-card">
            <h2>
              <Emo e="⚙️" />{' '}
              {tr(
                lang,
                'Shaxsiy ma’lumotlar',
                'Personal details',
                'Личные данные',
                'cabinet.personal-details.title',
              )}
            </h2>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await call('profile', { name, leaderboardVisible: visible });
                  toast(tr(lang, 'Saqlandi', 'Saved', 'Сохранено', 'cabinet.saved.message'));
                } catch (err) {
                  toast((err as Error).message);
                }
              }}
            >
              <label>
                {tr(
                  lang,
                  'Ism va familiya',
                  'Full name',
                  'Имя и фамилия',
                  'cabinet.full-name.label',
                )}
                <input
                  required
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className="checkbox-label">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                />
                {tr(
                  lang,
                  'Platforma reytingida ko‘rinish',
                  'Show me on the leaderboard',
                  'Показывать меня в рейтинге',
                  'cabinet.show-me-on-leaderboard.label',
                )}
              </label>
              <p className="muted">
                {tr(
                  lang,
                  'Umumiy akademik reytingda ism-familiya, guruh va ball ko‘rinadi.',
                  'The academic leaderboard shows your name, group and points.',
                  'В академическом рейтинге видны имя, группа и баллы.',
                  'cabinet.academic-leaderboard-shows-name.text',
                )}
              </p>
              <Button disabled={!u}>{t(lang, 'save', 'cabinet.save.button')}</Button>
            </form>
          </section>
          {/* 🛡 mustaqil rejim: parol, 2FA, qurilmalar, e-pochta, o'chirish so'rovi — app/api/account, app/api/auth/* */}
          {standalone && <StandaloneSecurity />}
          {/* 🕰 mustaqil rejim: eski platformadagi tarix (modul legacy-import; yo'q bo'lsa ko'rinmaydi) */}
          {standalone && <LegacyHistory />}
          {!standalone && u && <PremiumCard name={shown} {...subscription} />}
          <SkinSettings />
          <MenuPlaceSettings />
          {!standalone && <ChangePassword />}
          {!standalone && <GoogleLinkCard />}
          {!standalone && (
            <section className="panel profile-card">
              <PushToggle />
              <NotificationPreferences />
            </section>
          )}
          {!standalone && (
            <section className="panel profile-card">
              <h2>
                <Emo e="👥" />{' '}
                {tr(
                  lang,
                  'Hisob va guruh',
                  'Account and group',
                  'Аккаунт и группа',
                  'cabinet.account-group.title',
                )}
              </h2>
              <p className="muted">
                {u?.learnerType === 'independent'
                  ? tr(
                      lang,
                      'Mustaqil ta’lim · guruh talab qilinmaydi.',
                      'Independent learning · no group required.',
                      'Самостоятельное обучение · группа не требуется.',
                      'cabinet.independent-learning-no-university.text',
                    )
                  : tr(
                      lang,
                      'Guruhni almashtirish yoki hisob ma’lumotlarini ko‘rish.',
                      'Change your group or view account details.',
                      'Смена группы и данные аккаунта.',
                      'cabinet.change-group-view-account.text',
                    )}
              </p>
              <Button
                variant="outline"
                onClick={() => (legacy ? setAdvanced(!advanced) : setLogin(true))}
              >
                {tr(
                  lang,
                  'Hisob ma’lumotlari',
                  'Account details',
                  'Данные аккаунта',
                  'cabinet.account-details.button',
                )}
                <ArrowUpRight size={16} />
              </Button>
            </section>
          )}
          {!standalone && <AccountDelete />}
        </div>
      </div>
      {advanced && (
        <section className="panel">
          <NativeSurface
            className="native-workspace"
            title={tr(
              lang,
              'Hisob va guruh',
              'Account and group',
              'Аккаунт и группа',
              'cabinet.account-group.aria',
            )}
            src="/legacy/index.html?sqEmbed=account"
          />
        </section>
      )}
    </>
  );
}
