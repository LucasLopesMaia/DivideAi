import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import Constants from 'expo-constants';
import { Button, Card, Field, SimpleHeader, T, toast } from '../components/ui';
import { getServerConfig, hasBuiltInServer, resetServerConfigCache, testServer } from '../lib/backend';
import { getServerOverride, saveServerOverride } from '../lib/storage';
import { appDownloadLink, copy } from '../lib/share';
import { colors, fonts } from '../lib/theme';

export default function Settings() {
  const [url, setUrl] = useState('');
  const [key, setKey] = useState('');
  const [status, setStatus] = useState<'none' | 'builtin' | 'custom'>('none');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    (async () => {
      const override = await getServerOverride();
      if (override) {
        setUrl(override.url);
        setKey(override.key);
        setStatus('custom');
      } else {
        const cfg = await getServerConfig();
        setStatus(cfg ? 'builtin' : 'none');
      }
    })();
  }, []);

  const save = async () => {
    const cfg = { url: url.trim(), key: key.trim() };
    if (!/^https:\/\//.test(cfg.url) || !cfg.key) return toast('Preencha a URL (https://...) e a chave', 'error');
    setTesting(true);
    const err = await testServer(cfg);
    setTesting(false);
    if (err) return toast(err, 'error');
    await saveServerOverride(cfg);
    resetServerConfigCache();
    setStatus('custom');
    toast('Servidor conectado ✅');
  };

  const clear = async () => {
    await saveServerOverride(null);
    resetServerConfigCache();
    setUrl('');
    setKey('');
    setStatus(hasBuiltInServer() ? 'builtin' : 'none');
    toast('Voltou pro padrão');
  };

  const download = appDownloadLink();

  return (
    <View style={{ flex: 1 }}>
      <SimpleHeader title="Configurações" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 4, gap: 14, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 6 }}>
          <T variant="label">Servidor</T>
          <T style={{ fontFamily: fonts.bodyBlack, fontSize: 16 }}>
            {status === 'builtin' ? '🟢 Servidor do app (padrão)' : status === 'custom' ? '🟢 Servidor personalizado' : '📴 Sem servidor — eventos só neste celular'}
          </T>
          <T variant="caption">O servidor guarda os eventos pra galera ver e lançar gastos de qualquer celular.</T>
        </Card>

        <Card style={{ gap: 12 }}>
          <T variant="label">Usar outro servidor Supabase</T>
          <Field label="URL do projeto" value={url} onChangeText={setUrl} placeholder="https://xxxx.supabase.co" autoCapitalize="none" autoCorrect={false} keyboardType="url" />
          <Field label="Chave pública (anon / publishable)" value={key} onChangeText={setKey} placeholder="eyJ... ou sb_publishable_..." autoCapitalize="none" autoCorrect={false} />
          <Button title="Testar e salvar" onPress={save} loading={testing} small />
          {status === 'custom' ? <Button title="Voltar pro padrão" variant="ghost" onPress={clear} small /> : null}
          <T variant="caption">Todos da turma precisam usar o mesmo servidor pra ver o mesmo evento.</T>
        </Card>

        {download ? (
          <Card style={{ gap: 10 }}>
            <T variant="label">Chamar amigos</T>
            <T variant="caption">Quem ainda não tem o app baixa por este link:</T>
            <Text style={{ color: colors.primary, fontFamily: fonts.bodyBlack }}>{download}</Text>
            <Button
              title="Copiar link do app"
              small
              variant="secondary"
              onPress={async () => {
                await copy(download);
                toast('Link copiado');
              }}
            />
          </Card>
        ) : null}

        <T variant="caption" style={{ textAlign: 'center', marginTop: 10 }}>
          DivideAí v{Constants.expoConfig?.version ?? '1.0.0'} · feito com 💜
        </T>
      </ScrollView>
    </View>
  );
}
