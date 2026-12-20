import type React from 'react';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Avatar, Bouncy, Button, Card, HeroHeader, Row, Sheet, T, tap, toast } from './ui';
import { PersonForm } from './PersonForm';
import { getEvent, saveParticipant } from '../lib/backend';
import { primeEvent, setMe } from '../lib/store';
import { getMyEvents, upsertMyEvent } from '../lib/storage';
import { normalizeCode, uuid } from '../lib/id';
import { PERSON_COLORS, PERSON_EMOJIS, colors, fonts, radius } from '../lib/theme';
import type { EventData, Participant } from '../lib/types';

const LEN = 6;

export function JoinScreen({ initialCode }: { initialCode?: string }) {
  const [code, setCode] = useState(normalizeCode(initialCode ?? ''));
  const [loading, setLoading] = useState(false);
  const [event, setEvent] = useState<EventData | null>(null);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const input = useRef<React.ComponentRef<typeof TextInput>>(null);

  const lookup = async (value: string) => {
    const c = normalizeCode(value);
    if (c.length < LEN) return;
    setLoading(true);
    try {
      const mine = (await getMyEvents()).find((m) => m.code === c);
      const data = await getEvent(c);
      if (!data) {
        toast('Não achei esse código 🤔', 'error');
        return;
      }
      if (mine?.meId && data.participants.some((p) => p.id === mine.meId)) {
        primeEvent(data, mine.meId);
        router.replace(`/event/${c}`);
        return;
      }
      setEvent(data);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) lookup(initialCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const choose = async (p: Participant) => {
    if (!event) return;
    tap('success');
    primeEvent(event, p.id);
    await upsertMyEvent({ code: event.code, name: event.name, emoji: event.emoji, lastOpened: Date.now() });
    await setMe(event.code, p.id);
    router.replace(`/event/${event.code}`);
  };

  const addMe = async (p: Participant) => {
    if (!event) return;
    setSaving(true);
    try {
      await saveParticipant(event.code, p);
      const fresh = (await getEvent(event.code)) ?? { ...event, participants: [...event.participants, p] };
      setAdding(false);
      setEvent(fresh);
      await choose(p);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erro', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <HeroHeader onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}>
        <T variant="title" color="#fff">
          {event ? `${event.emoji} ${event.name}` : 'Entrar no evento 🔑'}
        </T>
        <T color="rgba(255,255,255,0.88)">{event ? 'Quem é você nessa turma?' : 'Digite o código que te mandaram'}</T>
      </HeroHeader>

      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
        {!event ? (
          <>
            <Bouncy onPress={() => input.current?.focus()}>
              <Row gap={8} style={{ justifyContent: 'center', marginTop: 10 }}>
                {Array.from({ length: LEN }).map((_, i) => (
                  <View key={i} style={[styles.box, code.length === i && styles.boxActive, code[i] ? styles.boxFilled : null]}>
                    <Text style={styles.boxText}>{code[i] ?? ''}</Text>
                  </View>
                ))}
              </Row>
            </Bouncy>
            <TextInput
              ref={input}
              value={code}
              onChangeText={(t) => {
                const c = normalizeCode(t).slice(0, LEN);
                setCode(c);
                if (c.length === LEN) lookup(c);
              }}
              autoFocus={!initialCode}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={LEN + 2}
              style={styles.hiddenInput}
            />
            <Button title="Entrar" icon="🚪" loading={loading} disabled={code.length < LEN} onPress={() => lookup(code)} />
            <T variant="caption" style={{ textAlign: 'center' }}>
              Dica: se você recebeu um link, é só tocar nele que o app abre direto aqui.
            </T>
          </>
        ) : (
          <>
            {event.participants.map((p) => (
              <Card key={p.id} onPress={() => choose(p)}>
                <Row>
                  <Avatar emoji={p.emoji} color={p.color} size={46} />
                  <View style={{ flex: 1 }}>
                    <T variant="h2">{p.name}</T>
                    <T variant="caption">{p.pix ? 'Pix cadastrado ✅' : 'Sem chave Pix ainda'}</T>
                  </View>
                  <Text style={{ fontSize: 22, color: colors.primary }}>›</Text>
                </Row>
              </Card>
            ))}
            <Button title="Não estou na lista" icon="🙋" variant="secondary" onPress={() => setAdding(true)} />
          </>
        )}
      </ScrollView>

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Entrar na turma">
        {event ? (
          <PersonForm
            initial={{
              id: uuid(),
              name: '',
              emoji: PERSON_EMOJIS[event.participants.length % PERSON_EMOJIS.length],
              color: PERSON_COLORS[event.participants.length % PERSON_COLORS.length],
            }}
            saveLabel="Entrar"
            loading={saving}
            onSave={addMe}
          />
        ) : null}
      </Sheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  box: { width: 48, height: 60, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  boxActive: { borderColor: colors.primary },
  boxFilled: { borderColor: colors.pink, backgroundColor: '#FFF0F7' },
  boxText: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.ink },
  hiddenInput: { position: 'absolute', opacity: 0, height: 1, width: 1 },
});
