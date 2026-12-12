import { useTranslation } from 'react-i18next';
import type { AdminReport } from '@contract';
import { Avatar, Badge, Button, Card } from '../../components/ui/ui';
import { formatDate, formatSlot } from '../../lib/dates';
import { ContentEvidence } from './ContentEvidence';
import styles from './Moderation.module.css';

/** One member report: who, why, where it came from and a snapshot of the reported profile. */
export function ReportRow({
  report,
  onDismiss,
  onAction,
}: {
  report: AdminReport;
  onDismiss: () => void;
  onAction: () => void;
}) {
  const { t, i18n } = useTranslation();
  const target = report.target?.firstName ?? '';
  const p = report.targetProfile;
  return (
    <Card as="li" alert={report.status === 'open'} className={styles.row}>
      <div className={styles.top}>
        <Avatar name={target} />
        <div className={styles.who}>
          <h3 className={styles.name}>{target}</h3>
          <p className={styles.when}>
            {t('moderation.reportedBy', { name: report.reporter.firstName })} ·{' '}
            {t('moderation.when', {
              date: formatDate(report.createdAt.slice(0, 10), i18n.language),
            })}
          </p>
        </div>
        <Badge tone="critical">{t(`reports.reason.${report.reason}`)}</Badge>
      </div>
      <p className={styles.meta}>
        {report.context && <>{t(`moderation.context.${report.context}`)} · </>}
        {t(report.targetContent ? 'moderation.openCountContent' : 'moderation.openCount', {
          count: report.openReportsOnTarget,
        })}
      </p>
      {report.note ? (
        <blockquote className={styles.quote} aria-label={t('moderation.reporterNote')}>
          {report.note}
        </blockquote>
      ) : (
        <p className={styles.meta}>{t('moderation.noNote')}</p>
      )}
      {report.targetContent ? (
        <ContentEvidence content={report.targetContent} author={report.target} />
      ) : (
        <>
          <h4 className={styles.meta}>{t('moderation.profile')}</h4>
          {p ? (
            <dl className={styles.facts}>
              <dt>{t('moderation.slot')}</dt>
              <dd>{formatSlot(p.usualSlot, i18n.language)}</dd>
              <dt>{t('moderation.goal')}</dt>
              <dd>{t(`buddy.goal.${p.goal}`)}</dd>
              <dt>{t('moderation.bio')}</dt>
              <dd>{p.bio || t('buddy.match.noBio')}</dd>
            </dl>
          ) : (
            <p className={styles.meta}>{t('moderation.noProfile')}</p>
          )}
        </>
      )}
      {report.status === 'open' ? (
        <div className={styles.actions}>
          <Button onClick={onDismiss}>{t('moderation.dismiss')}</Button>
          <Button variant="danger" onClick={onAction}>
            {t('moderation.takeAction')}
          </Button>
        </div>
      ) : (
        <p className={styles.meta}>
          {(report.actions.length ? report.actions : report.action ? [report.action] : []).map(
            (a) => (
              <span key={a}>{t(`moderation.outcome.${a}`)} · </span>
            ),
          )}
          {report.reviewedBy && (
            <>{t('moderation.reviewed', { name: report.reviewedBy.firstName })}</>
          )}
          {report.reviewNote && <> · {report.reviewNote}</>}
        </p>
      )}
    </Card>
  );
}
