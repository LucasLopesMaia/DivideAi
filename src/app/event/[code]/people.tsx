import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Avatar, Bouncy, Button, Card, Field, Row, Sheet, SimpleHeader, T, toast } from '../../../components/ui';
import { PersonForm } from '../../../components/PersonForm';
import { deleteParticipant, saveParticipant, updateEvent } from '../../../lib/backend';
import { mutate, setMe, useEvent } from '../../../lib/store';
import { removeMyEvent } from '../../../lib/storage';
import { uuid } from '../../../lib/id';
import { summarize } from '../../../lib/split';
import { formatMoney } from '../../../lib/money';
import { EVENT_EMOJIS, PERSON_COLORS, PERSON_EMOJIS, colors, fonts, radius } from '../../../lib/theme';
import type { Participant } from '../../../lib/types';

export default function PeopleScreen() {
  const { code, edit } = useLocalSearchParams<{ code: string; edit?: string }>();
  const { data: event, meId } = useEvent(code);
  const [editing, setEditing] = useState<Participant | null>(null);
  const [saving, setSaving] = useState(false);
  const [eventName, setEventName] = useState(event?.name ?? '');
  const [eventEmoji, setEventEmoji] = useState(event?.emoji ?? '🎉');

  useEffect(() => {
    if (edit && event) {
      const p = event.participants.find((x) => x.id === edit);
      if (p) setEditing(p);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [edit, event?.code]);

  useEffect(() => {
    if (event) {
      setEventName(event.name);
      setEventEmoji(event.emoji);
    }
  }, [event?.name, event?.emoji]);

  if (!event) return <SimpleHeader title="Carregando…" onBack={() => router.back()} />;

  const summaries = summarize(event);

  const save = async (p: Participant) => {
    setSaving(true);
    try {
      await mutate(event.code, () => saveParticipant(event.code, p));
      setEditing(null);
      toast('Salvo ✔');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro', 'error');
    } finally {
      setSaving(false);
    }
  };

  const remove = (p: Participant) => {
    Alert.alert(`Remover ${p.name}?`, 'Só dá pra remover quem não tem gastos nem pagamentos.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Remover',
        style: 'destructive',
        onPress: async () => {
          try {
            await mutate(event.code, () => deleteParticipant(event.code, p.id));
            setEditing(null);
          } catch (e) {
            toast(e instanceof Error ? e.message : 'Erro', 'error');
          }
        },
      },
    ]);
  };

  const n = event.participants.length;

  return (
    <View style={{ flex: 1 }}>
      <SimpleHeader title="Pessoas e evento" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        {event.participants.map((p) => {
          const s = summaries.find((x) => x.participant.id === p.id);
          return (
            <Card key={p.id} onPress={() => setEditing(p)}>
              <Row>
                <Avatar emoji={p.emoji} color={p.color} size={46} ring={p.id === meId} />
                <View style={{ flex: 1 }}>
                  <T variant="h2">
                    {p.name}
                    {p.id === meId ? <Text style={{ color: colors.primary }}> · você</Text> : null}
                  </T>
                  <T variant="caption" numberOfLines={1}>
                    {p.pix ? `Pix: ${p.pix}` : 'Sem chave Pix'} · pagou {formatMoney(s?.paid ?? 0)}
                  </T>
                </View>
                <Text style={{ color: colors.primary, fontFamily: fonts.bodyBlack }}>Editar</Text>
              </Row>
            </Card>
          );
        })}
        <Button
          title="Adicionar pessoa"
          icon="➕"
          variant="secondary"
          onPress={() =>
            setEditing({ id: uuid(), name: '', emoji: PERSON_EMOJIS[n % PERSON_EMOJIS.length], color: PERSON_COLORS[n % PERSON_COLORS.length] })
          }
        />

        <T variant="label" style={{ marginTop: 12 }}>
          Evento
        </T>
        <Card style={{ gap: 12 }}>
          <Field label="Nome" value={eventName} onChangeText={setEventName} maxLength={60} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {EVENT_EMOJIS.map((e) => (
              <Bouncy key={e} onPress={() => setEventEmoji(e)} style={[styles.emojiBox, e === eventEmoji && styles.emojiOn]}>
                <Text style={{ fontSize: 24 }}>{e}</Text>
              </Bouncy>
            ))}
          </ScrollView>
          <Button
            title="Salvar evento"
            small
            disabled={!eventName.trim() || (eventName === event.name && eventEmoji === event.emoji)}
            onPress={async () => {
              try {
                await mutate(event.code, () => updateEvent(event.code, { name: eventName.trim(), emoji: eventEmoji }));
                toast('Evento atualizado ✔');
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Erro', 'error');
              }
            }}
          />
        </Card>

        <Button title="Trocar quem eu sou" variant="ghost" onPress={() => router.push({ pathname: '/join', params: { c: event.code } })} />
        <Button
          title="Sair do evento neste celular"
          variant="danger"
          onPress={() =>
            Alert.alert('Sair do evento?', 'Ele some da sua lista, mas continua existindo pra galera. Dá pra voltar com o código.', [
              { text: 'Cancelar', style: 'cancel' },
              {
                text: 'Sair',
                style: 'destructive',
                onPress: async () => {
                  await setMe(event.code, null);
                  await removeMyEvent(event.code);
                  router.dismissAll();
                  router.replace('/');
                },
              },
            ])
          }
        />
      </ScrollView>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.name ? `Editar ${editing.name}` : 'Nova pessoa'}>
        {editing ? (
          <PersonForm
            key={editing.id}
            initial={editing}
            loading={saving}
            onSave={save}
            onDelete={event.participants.some((p) => p.id === editing.id) && editing.id !== meId ? () => remove(editing) : undefined}
          />
        ) : null}
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  emojiBox: { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3EFFF' },
  emojiOn: { backgroundColor: '#fff', borderWidth: 2.5, borderColor: colors.primary },
  _unused: { borderRadius: radius.sm },
});
