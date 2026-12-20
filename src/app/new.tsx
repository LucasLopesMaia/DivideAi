import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Bouncy, Button, Card, Field, HeroHeader, IconButton, Row, Sheet, T, tap, toast } from '../components/ui';
import { PersonForm } from '../components/PersonForm';
import { createEvent, getServerConfig } from '../lib/backend';
import { primeEvent, setMe } from '../lib/store';
import { upsertMyEvent } from '../lib/storage';
import { uuid } from '../lib/id';
import { EVENT_EMOJIS, PERSON_COLORS, PERSON_EMOJIS, colors, fonts, radius } from '../lib/theme';
import type { Participant } from '../lib/types';

function newPerson(name: string, index: number): Participant {
  return {
    id: uuid(),
    name,
    emoji: PERSON_EMOJIS[index % PERSON_EMOJIS.length],
    color: PERSON_COLORS[index % PERSON_COLORS.length],
    pix: null,
    pixType: null,
  };
}

export default function NewEvent() {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EVENT_EMOJIS[0]);
  const [me, setMeState] = useState<Participant>(() => newPerson('', 0));
  const [others, setOthers] = useState<Participant[]>([]);
  const [draft, setDraft] = useState('');
  const [editing, setEditing] = useState<Participant | null>(null);
  const [saving, setSaving] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    getServerConfig().then((c) => setOnline(Boolean(c)));
  }, []);

  const addDraft = () => {
    // accepts "Ana, Beto e Carol" in one go
    const names = draft
      .split(/,|\se\s|\n/)
      .map((n) => n.trim())
      .filter(Boolean);
    if (!names.length) return;
    tap();
    setOthers((list) => [...list, ...names.map((n, i) => newPerson(n, list.length + i + 1))]);
    setDraft('');
  };

  const create = async () => {
    if (!name.trim()) return toast('Dá um nome pro evento ✍️', 'error');
    if (!me.name.trim()) return toast('Coloca o seu nome', 'error');
    setSaving(true);
    try {
      const participants = [me, ...others];
      const data = await createEvent({ name: name.trim(), emoji, participants });
      primeEvent(data, me.id);
      await upsertMyEvent({ code: data.code, name: data.name, emoji: data.emoji, local: !online, lastOpened: Date.now() });
      await setMe(data.code, me.id);
      tap('success');
      router.replace({ pathname: '/event/[code]', params: { code: data.code, created: '1' } });
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro ao criar', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HeroHeader onBack={() => router.back()}>
        <T variant="title" color="#fff">
          Novo evento {emoji}
        </T>
        <T color="rgba(255,255,255,0.88)">Viagem, festa, república, churrasco…</T>
      </HeroHeader>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 18, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 14 }}>
          <Field label="Nome do evento" value={name} onChangeText={setName} placeholder="Ex.: Praia Ubatuba 🏖️" maxLength={60} autoFocus />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} keyboardShouldPersistTaps="handled">
            {EVENT_EMOJIS.map((e) => (
              <Bouncy key={e} onPress={() => setEmoji(e)} style={[styles.emojiBox, e === emoji && styles.emojiBoxOn]}>
                <Text style={{ fontSize: 26 }}>{e}</Text>
              </Bouncy>
            ))}
          </ScrollView>
        </Card>

        <Card style={{ gap: 12 }}>
          <T variant="label">Você</T>
          <Bouncy onPress={() => setEditing(me)}>
            <Row>
              <Avatar emoji={me.emoji} color={me.color} size={46} ring />
              <View style={{ flex: 1 }}>
                <T variant="h2">{me.name || 'Toque pra colocar seu nome'}</T>
                <T variant="caption">{me.pix ? `Pix: ${me.pix}` : 'Adicione sua chave Pix pra receber'}</T>
              </View>
              <Text style={{ color: colors.primary, fontFamily: fonts.bodyBlack }}>Editar</Text>
            </Row>
          </Bouncy>
        </Card>

        <Card style={{ gap: 12 }}>
          <T variant="label">Quem mais vai? ({others.length})</T>
          <Row>
            <View style={{ flex: 1 }}>
              <Field value={draft} onChangeText={setDraft} placeholder="Nomes separados por vírgula" onSubmitEditing={addDraft} returnKeyType="done" blurOnSubmit={false} />
            </View>
            <IconButton icon="+" onPress={addDraft} label="Adicionar" />
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {others.map((p) => (
              <Bouncy key={p.id} onPress={() => setEditing(p)} style={styles.personPill}>
                <Avatar emoji={p.emoji} color={p.color} size={28} />
                <Text style={styles.personName}>{p.name}</Text>
                <Bouncy onPress={() => setOthers((l) => l.filter((x) => x.id !== p.id))} hitSlop={10}>
                  <Text style={{ color: colors.inkSoft, fontSize: 16 }}>×</Text>
                </Bouncy>
              </Bouncy>
            ))}
          </View>
          <T variant="caption">Quem não estiver aqui pode entrar depois pelo código e se cadastrar sozinho.</T>
        </Card>

        {online === false ? (
          <Card style={{ backgroundColor: '#FFF6DD' }}>
            <T variant="caption" color="#8A6100">
              📴 Sem servidor configurado: este evento ficará salvo só neste celular. Configure o servidor em ⚙ para compartilhar com a galera.
            </T>
          </Card>
        ) : null}

        <Button title="Criar evento" icon="🚀" onPress={create} loading={saving} />
      </ScrollView>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing?.id === me.id ? 'Seus dados' : 'Editar pessoa'}>
        {editing ? (
          <PersonForm
            initial={editing}
            onSave={(p) => {
              if (p.id === me.id) setMeState(p);
              else setOthers((l) => l.map((x) => (x.id === p.id ? p : x)));
              setEditing(null);
            }}
          />
        ) : null}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  emojiBox: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F3EFFF' },
  emojiBoxOn: { backgroundColor: '#fff', borderWidth: 2.5, borderColor: colors.primary },
  personPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingLeft: 6, paddingRight: 12, borderRadius: radius.md, backgroundColor: '#F3EFFF' },
  personName: { fontFamily: fonts.bodyBold, fontSize: 15, color: colors.ink },
});
