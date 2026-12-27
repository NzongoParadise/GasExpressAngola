import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Product = {
  id: string;
  sellerProductId: string;
  name: string;
  capacityKg: string;
  price: string;
  availableQuantity: number;
  available: boolean;
  stockLabel: string;
};

type Seller = {
  id: string;
  name: string;
  latitude: string | null;
  longitude: string | null;
  products: Product[];
};

type Tab = 'home' | 'orders' | 'profile';

// Android Emulator uses 10.0.2.2 to reach the host machine.
// On a physical phone, replace this with the computer's LAN IP address.
const API_BASE_URL = Platform.select({
  android: 'http://10.0.2.2:4000',
  default: 'http://localhost:4000',
}) ?? 'http://localhost:4000';

function isProduct(value: unknown): value is Product {
  if (typeof value !== 'object' || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === 'string' &&
    typeof item.sellerProductId === 'string' &&
    typeof item.name === 'string' &&
    typeof item.capacityKg === 'string' &&
    typeof item.price === 'string' &&
    typeof item.availableQuantity === 'number' &&
    typeof item.available === 'boolean' &&
    typeof item.stockLabel === 'string'
  );
}

function isSeller(value: unknown): value is Seller {
  if (typeof value !== 'object' || value === null) return false;
  const seller = value as Record<string, unknown>;
  return (
    typeof seller.id === 'string' &&
    typeof seller.name === 'string' &&
    (typeof seller.latitude === 'string' || seller.latitude === null) &&
    (typeof seller.longitude === 'string' || seller.longitude === null) &&
    Array.isArray(seller.products) &&
    seller.products.every(isProduct)
  );
}

/** Formats a decimal string without converting money to a JS floating-point number. */
function formatKz(value: string): string {
  const [integerPart, fractionPart] = value.split('.');
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fraction = fractionPart ? `,${fractionPart.replace(/0+$/, '')}` : '';
  return `${grouped}${fraction === ',' ? '' : fraction} Kz`;
}

function ProductLine({ product }: { product: Product }) {
  return (
    <View style={styles.productLine}>
      <View style={styles.productCopy}>
        <Text style={styles.productName} numberOfLines={1}>
          {product.name} · {product.capacityKg} kg
        </Text>
        <Text style={styles.productStock}>
          {product.available ? `${product.stockLabel} · ${product.availableQuantity} un.` : 'Sem stock disponível'}
        </Text>
      </View>
      <Text style={styles.productPrice}>{formatKz(product.price)}</Text>
    </View>
  );
}

function SellerCard({ seller }: { seller: Seller }) {
  const availableProducts = seller.products.filter((product) => product.available);

  return (
    <View style={styles.sellerCard}>
      <View style={styles.sellerHeader}>
        <View style={styles.sellerMark}>
          <Text style={styles.sellerMarkText}>{seller.name.trim().charAt(0).toUpperCase() || 'G'}</Text>
        </View>
        <View style={styles.sellerHeading}>
          <Text style={styles.sellerName} numberOfLines={1}>{seller.name}</Text>
          <Text style={styles.sellerCaption}>Vendedor aprovado</Text>
        </View>
        <View style={styles.approvedBadge}>
          <Text style={styles.approvedText}>Aprovado</Text>
        </View>
      </View>

      <View style={styles.products}>
        {availableProducts.length > 0 ? (
          availableProducts.slice(0, 3).map((product) => (
            <ProductLine key={product.sellerProductId} product={product} />
          ))
        ) : (
          <Text style={styles.emptyStock}>Sem produtos com stock disponível neste momento.</Text>
        )}
      </View>
    </View>
  );
}

function InformationPanel({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <View style={styles.informationPanel}>
      <View style={styles.informationIcon}>
        <Text style={styles.informationIconText}>i</Text>
      </View>
      <Text style={styles.informationTitle}>{title}</Text>
      <Text style={styles.informationDescription}>{description}</Text>
    </View>
  );
}

export default function Home() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSellers() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(`${API_BASE_URL}/sellers/featured`, {
          method: 'GET',
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`O serviço respondeu com o código ${response.status}.`);
        }

        const payload: unknown = await response.json();
        if (!Array.isArray(payload) || !payload.every(isSeller)) {
          throw new Error('A resposta recebida do marketplace não tem o formato esperado.');
        }

        if (!controller.signal.aborted) setSellers(payload);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setSellers([]);
        setError(
          cause instanceof Error
            ? cause.message
            : 'Não foi possível contactar o marketplace.',
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    }

    void loadSellers();
    return () => controller.abort();
  }, [refreshKey]);

  const filteredSellers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-AO');
    if (!term) return sellers;

    return sellers.filter((seller) => {
      const sellerMatches = seller.name.toLocaleLowerCase('pt-AO').includes(term);
      const productMatches = seller.products.some((product) =>
        product.name.toLocaleLowerCase('pt-AO').includes(term),
      );
      return sellerMatches || productMatches;
    });
  }, [sellers, search]);

  const refresh = () => {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        >
          <View style={styles.header}>
            <View>
              <Text style={styles.brand}>GÁS EXPRESS</Text>
              <Text style={styles.location}>Marketplace de gás · Angola</Text>
            </View>
            <View style={styles.headerMark}>
              <Text style={styles.headerMarkText}>G</Text>
            </View>
          </View>

          {activeTab === 'home' ? (
            <>
              <View style={styles.hero}>
                <Text style={styles.heroEyebrow}>GÁS DE COZINHA</Text>
                <Text style={styles.heroTitle}>Encontre vendedores disponíveis.</Text>
                <Text style={styles.heroDescription}>
                  Consulte produtos e preços publicados pelos vendedores aprovados.
                </Text>
              </View>

              <View style={styles.searchBox}>
                <Text style={styles.searchIcon}>⌕</Text>
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Pesquisar vendedor ou produto"
                  placeholderTextColor="#8994a5"
                  style={styles.searchInput}
                  accessibilityLabel="Pesquisar vendedor ou produto"
                  returnKeyType="search"
                />
                {search.length > 0 ? (
                  <Pressable onPress={() => setSearch('')} accessibilityLabel="Limpar pesquisa">
                    <Text style={styles.clearSearch}>Limpar</Text>
                  </Pressable>
                ) : null}
              </View>

              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Vendedores aprovados</Text>
                  <Text style={styles.sectionSubtitle}>
                    {loading ? 'A consultar marketplace…' : `${filteredSellers.length} resultado(s)`}
                  </Text>
                </View>
                <Pressable onPress={refresh} style={styles.refreshButton} accessibilityRole="button">
                  <Text style={styles.refreshText}>Actualizar</Text>
                </Pressable>
              </View>

              {loading ? (
                <View style={styles.statePanel}>
                  <ActivityIndicator size="large" color="#f47b20" />
                  <Text style={styles.stateText}>A carregar vendedores e produtos…</Text>
                </View>
              ) : error ? (
                <View style={styles.errorPanel}>
                  <Text style={styles.errorTitle}>Não foi possível carregar o marketplace</Text>
                  <Text style={styles.errorText}>{error}</Text>
                  <Text style={styles.errorHint}>
                    Confirme se a API está activa e se o endereço API_BASE_URL aponta para o endereço correcto.
                  </Text>
                  <Pressable onPress={refresh} style={styles.retryButton}>
                    <Text style={styles.retryButtonText}>Tentar novamente</Text>
                  </Pressable>
                </View>
              ) : filteredSellers.length === 0 ? (
                <View style={styles.statePanel}>
                  <Text style={styles.emptyTitle}>
                    {search ? 'Nenhum resultado encontrado' : 'Ainda não há vendedores disponíveis'}
                  </Text>
                  <Text style={styles.stateText}>
                    {search
                      ? 'Experimente pesquisar por outro nome de vendedor ou produto.'
                      : 'Os vendedores aprovados e os seus produtos aparecerão aqui quando forem registados.'}
                  </Text>
                </View>
              ) : (
                filteredSellers.map((seller) => <SellerCard key={seller.id} seller={seller} />)
              )}
            </>
          ) : activeTab === 'orders' ? (
            <InformationPanel
              title="Os seus pedidos"
              description="O histórico e o acompanhamento de encomendas serão activados depois de concluirmos a autenticação e o registo transaccional dos pedidos."
            />
          ) : (
            <InformationPanel
              title="A sua conta"
              description="O registo, início de sessão e gestão do perfil ainda estão em implementação. Nenhuma conta demonstrativa é apresentada como conta real."
            />
          )}
        </ScrollView>

        <View style={styles.bottomNav}>
          <NavItem label="Início" active={activeTab === 'home'} onPress={() => setActiveTab('home')} />
          <NavItem label="Pedidos" active={activeTab === 'orders'} onPress={() => setActiveTab('orders')} />
          <NavItem label="Perfil" active={activeTab === 'profile'} onPress={() => setActiveTab('profile')} />
        </View>
      </View>
    </SafeAreaView>
  );
}

function NavItem({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.navItem}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
    >
      <View style={[styles.navIndicator, active && styles.navIndicatorActive]} />
      <Text style={[styles.navText, active && styles.navTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f5f7fb' },
  page: { flex: 1, backgroundColor: '#f5f7fb' },
  container: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
  brand: { color: '#172234', fontSize: 19, fontWeight: '900', letterSpacing: 0.5 },
  location: { color: '#798598', fontSize: 12, marginTop: 4 },
  headerMark: { height: 44, width: 44, borderRadius: 14, backgroundColor: '#172234', alignItems: 'center', justifyContent: 'center' },
  headerMarkText: { color: '#fff', fontSize: 22, fontWeight: '900' },
  hero: { backgroundColor: '#f47b20', borderRadius: 22, padding: 22, minHeight: 172, justifyContent: 'center', overflow: 'hidden' },
  heroEyebrow: { color: '#ffe6d4', fontSize: 10, fontWeight: '900', letterSpacing: 1.5 },
  heroTitle: { color: '#fff', fontSize: 27, fontWeight: '900', lineHeight: 33, marginTop: 8, maxWidth: 290 },
  heroDescription: { color: '#fff7f1', fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 300 },
  searchBox: { minHeight: 52, marginTop: 18, borderRadius: 14, backgroundColor: '#fff', borderWidth: 1, borderColor: '#e9edf3', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 },
  searchIcon: { fontSize: 22, color: '#8994a5', marginRight: 9 },
  searchInput: { flex: 1, color: '#172234', fontSize: 14, paddingVertical: 12 },
  clearSearch: { color: '#d66518', fontWeight: '800', fontSize: 11, paddingLeft: 8 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 25, marginBottom: 12 },
  sectionTitle: { color: '#172234', fontSize: 18, fontWeight: '900' },
  sectionSubtitle: { color: '#8994a5', fontSize: 11, marginTop: 4 },
  refreshButton: { paddingVertical: 8, paddingHorizontal: 11, backgroundColor: '#fff1e7', borderRadius: 10 },
  refreshText: { color: '#d66518', fontSize: 11, fontWeight: '800' },
  sellerCard: { backgroundColor: '#fff', borderRadius: 17, borderWidth: 1, borderColor: '#e9edf3', padding: 15, marginBottom: 12 },
  sellerHeader: { flexDirection: 'row', alignItems: 'center' },
  sellerMark: { height: 46, width: 46, borderRadius: 13, backgroundColor: '#fff1e7', alignItems: 'center', justifyContent: 'center' },
  sellerMarkText: { color: '#e66e1a', fontSize: 21, fontWeight: '900' },
  sellerHeading: { flex: 1, marginLeft: 11 },
  sellerName: { color: '#172234', fontSize: 15, fontWeight: '900' },
  sellerCaption: { color: '#8792a3', fontSize: 11, marginTop: 4 },
  approvedBadge: { paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, backgroundColor: '#e8f7ef' },
  approvedText: { color: '#177b50', fontSize: 10, fontWeight: '800' },
  products: { marginTop: 14, borderTopWidth: 1, borderTopColor: '#f0f2f6', paddingTop: 4 },
  productLine: { minHeight: 47, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: '#f3f5f8', gap: 10 },
  productCopy: { flex: 1 },
  productName: { color: '#273447', fontSize: 12, fontWeight: '700' },
  productStock: { color: '#19845b', fontSize: 10, marginTop: 4 },
  productPrice: { color: '#172234', fontSize: 12, fontWeight: '900' },
  emptyStock: { color: '#8792a3', fontSize: 12, paddingVertical: 12, lineHeight: 18 },
  statePanel: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#e9edf3', borderRadius: 16, padding: 22, alignItems: 'center', marginTop: 6 },
  stateText: { color: '#7c8798', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 10 },
  emptyTitle: { color: '#172234', fontSize: 14, fontWeight: '900', textAlign: 'center' },
  errorPanel: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#f6d6cc', borderRadius: 16, padding: 18, marginTop: 6 },
  errorTitle: { color: '#9e341c', fontSize: 14, fontWeight: '900' },
  errorText: { color: '#6b7280', fontSize: 12, lineHeight: 18, marginTop: 8 },
  errorHint: { color: '#8994a5', fontSize: 11, lineHeight: 17, marginTop: 7 },
  retryButton: { marginTop: 15, backgroundColor: '#172234', borderRadius: 10, paddingVertical: 11, alignItems: 'center' },
  retryButtonText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  informationPanel: { backgroundColor: '#fff', marginTop: 20, padding: 22, borderRadius: 18, borderWidth: 1, borderColor: '#e9edf3', alignItems: 'center' },
  informationIcon: { height: 42, width: 42, borderRadius: 21, backgroundColor: '#fff1e7', alignItems: 'center', justifyContent: 'center' },
  informationIconText: { color: '#d66518', fontSize: 20, fontWeight: '900' },
  informationTitle: { color: '#172234', fontSize: 18, fontWeight: '900', textAlign: 'center', marginTop: 15 },
  informationDescription: { color: '#758195', fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 9 },
  bottomNav: { minHeight: 66, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#e9edf3', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 12 },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  navIndicator: { width: 5, height: 5, borderRadius: 3, backgroundColor: 'transparent', marginBottom: 7 },
  navIndicatorActive: { width: 18, backgroundColor: '#f47b20' },
  navText: { color: '#9aa4b2', fontSize: 11, fontWeight: '600' },
  navTextActive: { color: '#172234', fontWeight: '900' },
});
