import { useMemo, useState } from 'react';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Avatar, Bouncy, Button, Card, Empty, Row, Sheet, T, tap, toast } from '../ui';
import { settle, summarize, type Transfer } from '../../lib/split';
import { formatMoney } from '../../lib/money';
import { buildPixPayload } from '../../lib/pix';
import { copy } from '../../lib/share';
import { addPayment, deletePayment } from '../../lib/backend';
import { mutate } from '../../lib/store';
import { uuid } from '../../lib/id';
import { colors, fonts, radius } from '../../lib/theme';
import type { EventData, Participant } from '../../lib/types';

export function SettleTab({ event, meId }: { event: EventData; meId: string | null }) {
  const summaries = useMemo(() => summarize(event), [event]);
  const transfers = useMemo(() => settle(summaries), [summaries]);
  const people = useMemo(() => new Map(event.participants.map((p) => [p.id, p])), [event.participants]);
  const [open, setOpen] = useState<Transfer | null>(null);
  const [paying, setPaying] = useState(false);

  const mine = transfers.filter((t) => t.from === meId || t.to === meId);
  const others = transfers.filter((t) => t.from !== meId && t.to !== meId);

  const markPaid = async (t: Transfer) => {
    setPaying(true);
    try {
      await mutate(event.code, () => addPayment(event.code, { id: uuid(), from: t.from, to: t.to, amount: t.amount }));
      tap('success');
      toast('Pagamento registrado 🎉');
      setOpen(null);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro', 'error');
    } finally {
      setPaying(false);
    }
  };

  const undoPayment = (id: string) => {
    Alert.alert('Desfazer pagamento?', 'O valor volta a aparecer como pendente.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Desfazer',
        style: 'destructive',
        onPress: () => mutate(event.code, () => deletePayment(event.code, id)).catch((e) => toast(String(e.message ?? e), 'error')),
      },
    ]);
  };

  if (event.expenses.length === 0) {
    return <Empty emoji="🤝" title="Nada pra acertar ainda" text="Quando tiver gastos, aqui aparece quem paga quem — com o menor número de Pix possível." />;
  }

  return (
    <View style={{ gap: 14 }}>
      {transfers.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 6, paddingVertical: 26 }}>
          <Text style={{ fontSize: 48 }}>🥳</Text>
          <T variant="h2">Tudo certo!</T>
          <T variant="caption">Ninguém deve nada pra ninguém.</T>
        </Card>
      ) : null}

      {mine.length ? <T variant="label">Com você</T> : null}
      {mine.map((t, i) => (
        <TransferCard key={`m${i}`} t={t} people={people} meId={meId} onPress={() => setOpen(t)} highlight />
      ))}
      {others.length ? <T variant="label">{mine.length ? 'Entre os outros' : 'Quem paga quem'}</T> : null}
      {others.map((t, i) => (
        <TransferCard key={`o${i}`} t={t} people={people} meId={meId} onPress={() => setOpen(t)} />
      ))}

      <T variant="label" style={{ marginTop: 6 }}>
        Saldos
      </T>
      <Card style={{ gap: 12 }}>
        {[...summaries]
          .sort((a, b) => b.balance - a.balance)
          .map((s) => (
            <Row key={s.participant.id}>
              <Avatar emoji={s.participant.emoji} color={s.participant.color} size={34} />
              <T style={{ flex: 1, fontFamily: fonts.bodyBlack }} numberOfLines={1}>
                {s.participant.name}
                {s.participant.id === meId ? ' (você)' : ''}
              </T>
              <Text style={[styles.balance, { color: s.balance > 0 ? colors.green : s.balance < 0 ? colors.red : colors.inkSoft }]}>
                {s.balance === 0 ? 'quite' : formatMoney(s.balance, { sign: true })}
              </Text>
            </Row>
          ))}
      </Card>

      {event.payments.length ? (
        <>
          <T variant="label" style={{ marginTop: 6 }}>
            Pagamentos feitos
          </T>
          <Card style={{ gap: 12 }}>
            {[...event.payments].reverse().map((p) => {
              const from = people.get(p.from);
              const to = people.get(p.to);
              return (
                <Bouncy key={p.id} onLongPress={() => undoPayment(p.id)} onPress={() => toast('Segure pra desfazer')}>
                  <Row>
                    <Text style={{ fontSize: 20 }}>✅</Text>
                    <T style={{ flex: 1 }} numberOfLines={2}>
                      <Text style={{ fontFamily: fonts.bodyBlack }}>{from?.name ?? '?'}</Text> pagou{' '}
                      <Text style={{ fontFamily: fonts.bodyBlack }}>{to?.name ?? '?'}</Text>
                    </T>
                    <T style={{ fontFamily: fonts.display }}>{formatMoney(p.amount)}</T>
                  </Row>
                </Bouncy>
              );
            })}
          </Card>
        </>
      ) : null}

      <Sheet visible={!!open} onClose={() => setOpen(null)}>
        {open ? (
          <PixPanel
            t={open}
            from={people.get(open.from)}
            to={people.get(open.to)}
            meId={meId}
            eventName={event.name}
            loading={paying}
            onPaid={() => markPaid(open)}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

function TransferCard({ t, people, meId, onPress, highlight }: { t: Transfer; people: Map<string, Participant>; meId: string | null; onPress: () => void; highlight?: boolean }) {
  const from = people.get(t.from);
  const to = people.get(t.to);
  const iPay = t.from === meId;
  const iReceive = t.to === meId;
  return (
    <Card onPress={onPress} style={highlight ? { borderWidth: 2, borderColor: iPay ? '#FFC2D1' : '#B5F0DD' } : undefined}>
      <Row>
        <Avatar emoji={from?.emoji ?? '?'} color={from?.color ?? colors.inkSoft} size={40} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={[styles.transferValue, { color: iPay ? colors.red : iReceive ? colors.green : colors.ink }]}>{formatMoney(t.amount)}</Text>
          <Text style={styles.arrow}>━━━━━➜</Text>
          <T variant="caption" numberOfLines={1}>
            {iPay ? `Você paga ${to?.name}` : iReceive ? `${from?.name} te paga` : `${from?.name} paga ${to?.name}`}
          </T>
        </View>
        <Avatar emoji={to?.emoji ?? '?'} color={to?.color ?? colors.inkSoft} size={40} />
      </Row>
    </Card>
  );
}

function PixPanel({
  t,
  from,
  to,
  meId,
  eventName,
  loading,
  onPaid,
}: {
  t: Transfer;
  from?: Participant;
  to?: Participant;
  meId: string | null;
  eventName: string;
  loading: boolean;
  onPaid: () => void;
}) {
  const payload = to?.pix ? buildPixPayload({ key: to.pix, keyType: to.pixType, name: to.name, amountCents: t.amount }) : null;
  const iPay = t.from === meId;
  return (
    <View style={{ gap: 14, alignItems: 'stretch' }}>
      <Row style={{ justifyContent: 'center' }} gap={14}>
        <Avatar emoji={from?.emoji ?? '?'} color={from?.color ?? colors.inkSoft} size={52} />
        <Text style={{ fontSize: 26 }}>➜</Text>
        <Avatar emoji={to?.emoji ?? '?'} color={to?.color ?? colors.inkSoft} size={52} />
      </Row>
      <View style={{ alignItems: 'center' }}>
        <T variant="caption">{iPay ? `Você paga ${to?.name}` : `${from?.name} paga ${to?.name}`}</T>
        <Text style={styles.bigValue}>{formatMoney(t.amount)}</Text>
      </View>
      {payload ? (
        <>
          <View style={styles.qrBox}>
            <QRCode value={payload} size={170} color={colors.ink} backgroundColor="#fff" />
          </View>
          <T variant="caption" style={{ textAlign: 'center' }}>
            Pix de {to?.name}: {to?.pix}
          </T>
          <Button
            title="Copiar Pix copia e cola"
            icon="📋"
            variant="mint"
            onPress={async () => {
              await copy(payload);
              toast('Copiado! Cola no app do banco 💸');
            }}
          />
          <Row>
            <Button
              title="Só a chave"
              small
              variant="secondary"
              style={{ flex: 1 }}
              onPress={async () => {
                await copy(to?.pix ?? '');
                toast('Chave copiada');
              }}
            />
            <Button
              title="Mandar cobrança"
              small
              variant="secondary"
              style={{ flex: 1 }}
              onPress={async () => {
                const message = `Oi ${from?.name}! Do "${eventName}" ficou ${formatMoney(t.amount)} pra ${to?.name} 😉\nPix copia e cola:\n${payload}`;
                try {
                  await Share.share({ message });
                } catch {
                  await copy(message);
                  toast('Mensagem copiada');
                }
              }}
            />
          </Row>
        </>
      ) : (
        <Card style={{ backgroundColor: '#FFF6DD' }}>
          <T variant="caption" color="#8A6100">
            {to?.name} ainda não cadastrou uma chave Pix. Dá pra adicionar em 👥 Pessoas.
          </T>
        </Card>
      )}
      <Button title="Marcar como pago" icon="✅" onPress={onPaid} loading={loading} />
    </View>
  );
}

const styles = StyleSheet.create({
  balance: { fontFamily: fonts.displayBold, fontSize: 16 },
  transferValue: { fontFamily: fonts.displayBold, fontSize: 19 },
  arrow: { color: colors.line, fontSize: 12, letterSpacing: -1 },
  bigValue: { fontFamily: fonts.displayBold, fontSize: 38, color: colors.ink },
  qrBox: { alignSelf: 'center', padding: 14, backgroundColor: '#fff', borderRadius: radius.md },
});
