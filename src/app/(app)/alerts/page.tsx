import { AlertList } from '@/components/alert-list';
import { Empty } from '@/components/ui';
import { HEAVY, TYPED_DAYS, VALUED_DAYS } from '@/lib/alerts';
import { openAlerts } from '@/server/alerts';
import { openBook } from '@/server/book';
import { titled } from '@/server/title';

export const generateMetadata = titled(['التنبيهات', 'Alerts']);

export default async function Alerts() {
  const { f: { t } } = await openBook(), list = await openAlerts();
  return <><h1 className="mb">{t(['التنبيهات', 'Alerts'])}</h1>
    {list.length ? <section className="card"><AlertList list={list} t={t} /></section> : <Empty art="tea" title={t(['كله تمام', 'All clear'])} text={t(['مفيش حاجة محتاجة منك حاجة دلوقتي.', 'Nothing needs you right now.'])} />}
    <p className="s gap">{t([`بننبّهك لما سعر سوق يتأخر، أو سعر كتبته بنفسك يعدّي ${TYPED_DAYS} يوم، أو تقييم عقار أو أصل تاني يعدّي ${VALUED_DAYS} يوم، أو نوع واحد يبقى أكتر من ${HEAVY}% من أصولك. التنبيه بيختفي لوحده لما سببه يخلص.`, `You are told when a market price is late, a price you typed is over ${TYPED_DAYS} days old, a valuation of property or another asset is over ${VALUED_DAYS} days old, or one kind passes ${HEAVY}% of your assets. An alert goes away by itself once its reason is gone.`])}</p></>;
}
