import { useTranslation } from 'react-i18next';
import { Send } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Badge, Card, EmptyState, Table } from '../../components/ui/ui';
import { PreviewActionButton } from '../../preview/ui/PreviewActionSheet';
import { SampleTag } from '../../preview/ui/SampleTag';
import { useMessaging, useToggleWhatsapp, useWhatsappEvents } from './messagingQueries';
import styles from './Messaging.module.css';

/**
 * Owner: which messages go out on which channel. No provider is connected yet, so the WhatsApp switches are
 * a local plan, the templates are drafts, and nothing has been sent. Sample data.
 */
export default function MessagingPage() {
  const { t } = useTranslation('preview');
  const data = useMessaging().data;
  const on = useWhatsappEvents();
  const toggle = useToggleWhatsapp();
  if (!data) return null;
  return (
    <Page
      title={t('messaging.title')}
      actions={
        <PreviewActionButton icon={Send} compact what={t('messaging.testWhat')}>
          {t('messaging.test')}
        </PreviewActionButton>
      }
    >
      <div className={styles.page}>
        <div>
          <SampleTag />
        </div>

        <Card as="section" className={styles.section} aria-labelledby="channels-title">
          <h2 id="channels-title" className={styles.h2}>
            {t('messaging.channels.title')}
          </h2>
          <ul className={styles.rows}>
            <li className={styles.row}>
              <span>{t('messaging.channels.whatsapp')}</span>
              <Badge tone="warning">{t('messaging.channels.noProvider')}</Badge>
            </li>
            <li className={styles.row}>
              <span>{t('messaging.channels.sms')}</span>
              <Badge tone="warning">{t('messaging.channels.notConnected')}</Badge>
            </li>
          </ul>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="events-title">
          <h2 id="events-title" className={styles.h2}>
            {t('messaging.events.title')}
          </h2>
          <div className={styles.events}>
            <Table label={t('messaging.events.title')}>
              <thead>
                <tr>
                  <th scope="col">{t('messaging.events.event')}</th>
                  <th scope="col">{t('messaging.events.inApp')}</th>
                  <th scope="col">{t('messaging.events.push')}</th>
                  <th scope="col">{t('messaging.events.whatsapp')}</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((e) => {
                  const name = t(`messaging.event.${e.key}`);
                  const checked = on.includes(e.key);
                  const state = t(`messaging.channelState.${e.inAppPush}`);
                  return (
                    <tr key={e.key}>
                      <th scope="row">{name}</th>
                      <td>{state}</td>
                      <td>{state}</td>
                      <td>
                        <label className={styles.switch}>
                          <input
                            type="checkbox"
                            role="switch"
                            checked={checked}
                            onChange={() => toggle.mutate(e.key)}
                            aria-label={t('messaging.events.whatsappFor', { event: name })}
                          />
                          {checked
                            ? t('messaging.events.whatsappOn')
                            : t('messaging.events.whatsappOff')}
                        </label>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
          <p className={styles.note}>{t('messaging.events.note')}</p>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="templates-title">
          <h2 id="templates-title" className={styles.h2}>
            {t('messaging.templates.title')}
          </h2>
          <Badge tone="warning">{t('messaging.templates.status')}</Badge>
          <ul className={styles.templates}>
            {data.templates.map((tpl) => (
              <li key={tpl.key} className={styles.template}>
                <h3 className={styles.h3}>{t(`messaging.event.${tpl.key}`)}</h3>
                <span className={styles.lang}>{t('messaging.templates.en')}</span>
                <p className={styles.text} lang="en">
                  {tpl.en}
                </p>
                <span className={styles.lang}>{t('messaging.templates.hi')}</span>
                <p className={styles.text} lang="hi">
                  {tpl.hi}
                </p>
              </li>
            ))}
          </ul>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="optin-title">
          <h2 id="optin-title" className={styles.h2}>
            {t('messaging.optIn.title')}
          </h2>
          <p>
            {t('messaging.optIn.count', {
              opted: data.optIn.opted,
              total: data.optIn.trainers,
            })}
          </p>
          <p className={styles.note}>{t('messaging.optIn.note')}</p>
        </Card>

        <Card as="section" className={styles.section} aria-labelledby="log-title">
          <h2 id="log-title" className={styles.h2}>
            {t('messaging.log.title')}
          </h2>
          <EmptyState title={t('messaging.log.empty')} />
        </Card>
      </div>
    </Page>
  );
}
