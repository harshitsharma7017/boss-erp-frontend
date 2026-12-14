import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../lib/auth';
import { formatPhone } from '../lib/phone';
import { Page } from '../components/ui/Page';
import { Avatar, Badge, Button, Card } from '../components/ui/ui';
import { AvatarMenu } from './profile/AvatarMenu';
import { MemberProfile } from './profile/MemberProfile';
import { PasswordCard, PhoneEditor } from './profile/shared';
import styles from './Profile.module.css';

function PhoneCard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!user) return null;
  const missing = !user.phone;
  const open = editing || missing;

  return (
    <Card pad as="section" aria-labelledby="phone-title">
      <div className={styles.section}>
        <h2 id="phone-title">{t('profile.phoneTitle')}</h2>
        {missing && <p className={styles.prompt}>{t('profile.phonePrompt')}</p>}
        {!missing && !open && <p className={styles.phone}>{formatPhone(user.phone!)}</p>}
        <p className={styles.note}>{t('profile.phoneNote')}</p>
        {open ? (
          <PhoneEditor
            missing={missing}
            onDone={() => {
              setEditing(false);
              setSaved(true);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className={styles.actions}>
            <Button
              onClick={() => {
                setSaved(false);
                setEditing(true);
              }}
            >
              {t('profile.phoneEdit')}
            </Button>
          </div>
        )}
        <p role="status" className={styles.success}>
          {saved ? t('profile.phoneSaved') : ''}
        </p>
      </div>
    </Card>
  );
}

/** The signed-in user's own profile. Members get the member layout; staff keep the account card. */
export function Profile() {
  const { user } = useAuth();
  const { t } = useTranslation();
  if (!user) return null;
  if (user.role === 'member') return <MemberProfile />;

  return (
    <Page title={t('nav.profile')}>
      <div className={styles.stack}>
        <Card pad as="section" aria-label={t('profile.account')}>
          <div className={styles.head}>
            <AvatarMenu className={styles.photoButton}>
              <Avatar name={user.firstName} src={user.avatarUrl} xl ring />
            </AvatarMenu>
            <span className={styles.name}>{user.firstName}</span>
          </div>
          {/* Stat strip (mood board), real fields only. The phone has its own card below. */}
          <dl className={styles.strip}>
            <div>
              <dt>{t('users.role')}</dt>
              <dd>
                <Badge tone="dark">{t(`users.roles.${user.role}`)}</Badge>
              </dd>
            </div>
            <div>
              <dt>{t('login.email')}</dt>
              <dd className={styles.email}>{user.email}</dd>
            </div>
          </dl>
        </Card>

        <PhoneCard />
        <PasswordCard />
      </div>
    </Page>
  );
}
