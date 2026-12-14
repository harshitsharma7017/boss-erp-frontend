import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { formatPhone } from '../../lib/phone';
import { PhoneEditor } from './shared';
import styles from './MemberProfile.module.css';

/**
 * Full details: read-only by default. Edit in the header opens the mobile-number form (the only
 * field a member can change) with Save and Cancel. A missing number opens the form straight away.
 */
export function DetailsCard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  if (!user) return null;
  const missing = !user.phone;
  const open = editing || missing;
  return (
    <Card pad as="section" aria-labelledby="details-title">
      <div className={styles.cardHead}>
        <h2 id="details-title" className={styles.h2}>
          {t('profile.details.title')}
        </h2>
        {!open && (
          <Button
            icon={Pencil}
            onClick={() => {
              setSaved(false);
              setEditing(true);
            }}
          >
            {t('profile.details.edit')}
          </Button>
        )}
      </div>
      <dl className={styles.details}>
        <div>
          <dt>{t('profile.details.name')}</dt>
          <dd>{user.firstName}</dd>
        </div>
        <div>
          <dt>{t('login.email')}</dt>
          <dd className={styles.wrap}>{user.email}</dd>
        </div>
        <div>
          <dt>{t('users.role')}</dt>
          <dd>
            <Badge tone="dark">{t(`users.roles.${user.role}`)}</Badge>
          </dd>
        </div>
        <div>
          <dt>{t('profile.phoneTitle')}</dt>
          <dd className={styles.mono}>{user.phone ? formatPhone(user.phone) : '–'}</dd>
        </div>
      </dl>
      <p className={styles.note}>{t('profile.phoneNote')}</p>
      {missing && <p className={styles.prompt}>{t('profile.phonePrompt')}</p>}
      {open && (
        <PhoneEditor
          missing={missing}
          onDone={() => {
            setEditing(false);
            setSaved(true);
          }}
          onCancel={() => setEditing(false)}
        />
      )}
      <p role="status" className={styles.success}>
        {saved ? t('profile.phoneSaved') : ''}
      </p>
    </Card>
  );
}
