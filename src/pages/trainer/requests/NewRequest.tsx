import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { REQUEST_TYPES, type RequestType } from '@contract';
import { Plus } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Button, Card } from '../../../components/ui/ui';
import { ApiError } from '../../../lib/api';
import { addDays, todayIst } from '../../../lib/dates';
import styles from './Requests.module.css';
import { useCreateRequest, usePartners } from './requestsQueries';

/** T3: ask for a swap or a day off. The owner decides. */
export function NewRequest() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const today = todayIst();
  const partners = usePartners();
  const create = useCreateRequest();
  const [type, setType] = useState<RequestType>('swap');
  const [date, setDate] = useState(today);
  const [partner, setPartner] = useState('');
  const [reason, setReason] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(
      {
        type,
        date,
        reason: reason.trim(),
        ...(type === 'swap' && partner ? { swapWithId: partner } : {}),
      },
      { onSuccess: () => void navigate('/trainer/requests') },
    );
  };

  const code = create.error instanceof ApiError ? create.error.code : undefined;
  const errorKey = code && `requests.errors.${code}`;

  return (
    <Page icon={Plus} title={t('requests.new')} subtitle={t('requests.newHint')}>
      <Card pad>
        <form className={styles.form} onSubmit={submit}>
          <fieldset className={styles.fieldset}>
            <legend>{t('requests.type')}</legend>
            {REQUEST_TYPES.map((value) => (
              <label key={value} className={styles.choice}>
                <input
                  type="radio"
                  name="type"
                  value={value}
                  checked={type === value}
                  onChange={() => setType(value)}
                />
                {t(`requests.types.${value}`)}
              </label>
            ))}
          </fieldset>
          <label className={styles.field}>
            {t('requests.date')}
            <input
              type="date"
              required
              min={today}
              max={addDays(today, 90)}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={styles.input}
            />
          </label>
          {type === 'swap' && (
            <label className={styles.field}>
              {t('requests.partner')}
              <select
                value={partner}
                onChange={(e) => setPartner(e.target.value)}
                className={styles.input}
              >
                <option value="">{t('requests.partnerAny')}</option>
                {partners.data?.trainers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.firstName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className={styles.field}>
            {t('requests.reason')}
            <textarea
              required
              maxLength={280}
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={styles.input}
            />
          </label>
          {create.isError && (
            <p role="alert">
              {errorKey && code !== 'validation_error'
                ? t([errorKey, 'requests.errors.generic'])
                : t('requests.errors.generic')}
            </p>
          )}
          <Button
            type="submit"
            variant="primary"
            className={styles.submit}
            disabled={create.isPending || !reason.trim()}
          >
            {t('requests.submit')}
          </Button>
        </form>
      </Card>
    </Page>
  );
}
