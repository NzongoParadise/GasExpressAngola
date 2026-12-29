import { useEffect, useMemo, useState } from "react";
import * as SecureStore from "expo-secure-store";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

declare const process: {
  env: {
    EXPO_PUBLIC_API_BASE_URL?: string;
  };
};

type Product = {
  id: string;
  sellerProductId: string;
  name: string;
  capacityKg: string;
  price: string;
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

type Tab = "home" | "orders" | "profile";

type SessionUser = {
  id: string;
  phone: string;
  name: string | null;
  roles: string[];
};

type SellerProfile = {
  id: string;
  businessName: string;
  approved: boolean;
  status: "APPROVED" | "PENDING_APPROVAL";
};

type SellerProductItem = {
  id: string;
  productId: string;
  name: string;
  capacityKg: string;
  price: string;
  active: boolean;
  stock: {
    physical: number;
    reserved: number;
    available: number;
  };
};

type GlobalCatalogProduct = {
  id: string;
  name: string;
  capacityKg: string;
};

// Android Emulator uses 10.0.2.2 to reach the host machine.
// On a physical phone, replace this with the computer's LAN IP address.
const AUTH_TOKEN_KEY = "gas-express-access-token";
const OTP_RESEND_COOLDOWN_MS = 60_000;

const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, "") ||
  (__DEV__
    ? (Platform.select({
        android: "http://10.0.2.2:4000",
        default: "http://localhost:4000",
      }) ?? null)
    : null);

function apiUrl(path: string): string {
  if (!API_BASE_URL) {
    throw new Error("Configure EXPO_PUBLIC_API_BASE_URL para ligar à API.");
  }
  if (!__DEV__ && !API_BASE_URL.startsWith("https://")) {
    throw new Error(
      "A API tem de usar HTTPS fora do ambiente de desenvolvimento.",
    );
  }
  return `${API_BASE_URL}${path}`;
}

function isPositivePrice(value: string): boolean {
  return (
    /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/.test(value) && /[1-9]/.test(value)
  );
}

function isProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    typeof item.sellerProductId === "string" &&
    typeof item.name === "string" &&
    typeof item.capacityKg === "string" &&
    typeof item.price === "string" &&
    typeof item.available === "boolean" &&
    typeof item.stockLabel === "string"
  );
}

function isSeller(value: unknown): value is Seller {
  if (typeof value !== "object" || value === null) return false;
  const seller = value as Record<string, unknown>;
  return (
    typeof seller.id === "string" &&
    typeof seller.name === "string" &&
    (typeof seller.latitude === "string" || seller.latitude === null) &&
    (typeof seller.longitude === "string" || seller.longitude === null) &&
    Array.isArray(seller.products) &&
    seller.products.every(isProduct)
  );
}

/** Formats a decimal string without converting money to a JS floating-point number. */
function formatKz(value: string): string {
  const [integerPart, fractionPart] = value.split(".");
  const grouped = integerPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const fraction = fractionPart ? `,${fractionPart.replace(/0+$/, "")}` : "";
  return `${grouped}${fraction === "," ? "" : fraction} Kz`;
}

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function maskAngolanPhone(value: string): string {
  const digits = value.replace(/\D/g, "");
  const localNumber = digits.startsWith("244") ? digits.slice(3) : digits;
  if (localNumber.length !== 9) return value;
  return `+244 ${localNumber[0]}XX XXX XXX`;
}

function ProductLine({ product }: { product: Product }) {
  return (
    <View style={styles.productLine}>
      <View style={styles.productCopy}>
        <Text style={styles.productName} numberOfLines={1}>
          {product.name} · {product.capacityKg} kg
        </Text>
        <Text style={styles.productStock}>
          {product.available ? product.stockLabel : "Sem stock disponível"}
        </Text>
      </View>
      <Text style={styles.productPrice}>{formatKz(product.price)}</Text>
    </View>
  );
}

function SellerCard({ seller }: { seller: Seller }) {
  const availableProducts = seller.products.filter(
    (product) => product.available,
  );

  return (
    <View style={styles.sellerCard}>
      <View style={styles.sellerHeader}>
        <View style={styles.sellerMark}>
          <Text style={styles.sellerMarkText}>
            {seller.name.trim().charAt(0).toUpperCase() || "G"}
          </Text>
        </View>
        <View style={styles.sellerHeading}>
          <Text style={styles.sellerName} numberOfLines={1}>
            {seller.name}
          </Text>
          <Text style={styles.sellerCaption}>Vendedor aprovado</Text>
        </View>
        <View style={styles.approvedBadge}>
          <Text style={styles.approvedText}>Aprovado</Text>
        </View>
      </View>

      <View style={styles.products}>
        {availableProducts.length > 0 ? (
          availableProducts
            .slice(0, 3)
            .map((product) => (
              <ProductLine key={product.sellerProductId} product={product} />
            ))
        ) : (
          <Text style={styles.emptyStock}>
            Sem produtos com stock disponível neste momento.
          </Text>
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
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [refreshKey, setRefreshKey] = useState(0);

  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<SessionUser | null>(null);
  const [authRestoring, setAuthRestoring] = useState(true);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMode, setAuthMode] = useState<"LOGIN" | "REGISTER">("LOGIN");
  const [authPhone, setAuthPhone] = useState("");
  const [authName, setAuthName] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpRequested, setOtpRequested] = useState(false);
  const [developmentOtpCode, setDevelopmentOtpCode] = useState<string | null>(
    null,
  );
  const [otpResendAt, setOtpResendAt] = useState<number | null>(null);
  const [otpResendCountdownSeconds, setOtpResendCountdownSeconds] = useState(0);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [sellerApplicationName, setSellerApplicationName] = useState("");
  const [sellerProfile, setSellerProfile] = useState<SellerProfile | null>(
    null,
  );
  const [sellerProducts, setSellerProducts] = useState<SellerProductItem[]>([]);
  const [sellerCatalog, setSellerCatalog] = useState<GlobalCatalogProduct[]>(
    [],
  );
  const [selectedCatalogProductId, setSelectedCatalogProductId] = useState("");
  const [newSellerPrice, setNewSellerPrice] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [sellerLoading, setSellerLoading] = useState(false);
  const [sellerError, setSellerError] = useState<string | null>(null);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [stockReasons, setStockReasons] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!otpRequested || otpResendAt === null) {
      setOtpResendCountdownSeconds(0);
      return;
    }

    const updateCountdown = () => {
      setOtpResendCountdownSeconds(
        Math.max(0, Math.ceil((otpResendAt - Date.now()) / 1000)),
      );
    };

    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [otpRequested, otpResendAt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSellers() {
      setLoading(true);
      setError(null);

      try {
        const response = await fetch(apiUrl("/sellers/featured"), {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(
            `O serviço respondeu com o código ${response.status}.`,
          );
        }

        const payload: unknown = await response.json();
        if (!Array.isArray(payload) || !payload.every(isSeller)) {
          throw new Error(
            "A resposta recebida do marketplace não tem o formato esperado.",
          );
        }

        if (!controller.signal.aborted) setSellers(payload);
      } catch (cause) {
        if (controller.signal.aborted) return;
        setSellers([]);
        setError(
          cause instanceof Error
            ? cause.message
            : "Não foi possível contactar o marketplace.",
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

  useEffect(() => {
    let active = true;

    async function restoreSession() {
      try {
        const storedToken = await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
        if (!storedToken) return;

        const response = await fetch(apiUrl("/auth/me"), {
          headers: {
            Accept: "application/json",
            Authorization: "Bearer " + storedToken,
          },
        });

        if (response.status === 401 || response.status === 403) {
          await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY);
          return;
        }

        if (!response.ok) {
          throw new Error("Não foi possível validar a sessão guardada.");
        }

        const payload = await response.json();
        if (active && payload?.user) {
          setAuthToken(storedToken);
          setAuthUser(payload.user as SessionUser);
        }
      } catch (cause) {
        if (active) {
          setAuthError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível validar a sessão neste momento.",
          );
        }
      } finally {
        if (active) setAuthRestoring(false);
      }
    }

    void restoreSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authToken || !authUser?.roles.includes("SELLER")) {
      setSellerProfile(null);
      setSellerProducts([]);
      setSellerCatalog([]);
      setSellerLoading(false);
      return;
    }

    let active = true;

    async function loadSellerWorkspace() {
      setSellerLoading(true);
      setSellerError(null);

      try {
        const profileResponse = await fetch(apiUrl("/seller/profile"), {
          headers: {
            Accept: "application/json",
            Authorization: "Bearer " + authToken,
          },
        });

        if (!profileResponse.ok) {
          throw new Error("Não foi possível consultar o perfil de vendedor.");
        }

        const profile = await profileResponse.json();
        if (!active) return;
        setSellerProfile(profile as SellerProfile);

        if (profile?.approved === true) {
          const [productsResponse, catalogResponse] = await Promise.all([
            fetch(apiUrl("/seller/products"), {
              headers: {
                Accept: "application/json",
                Authorization: "Bearer " + authToken,
              },
            }),
            fetch(apiUrl("/catalog/products"), {
              headers: { Accept: "application/json" },
            }),
          ]);

          if (!productsResponse.ok) {
            throw new Error(
              "Não foi possível carregar o catálogo do estabelecimento.",
            );
          }
          if (!catalogResponse.ok) {
            throw new Error(
              "Não foi possível carregar o catálogo global de produtos.",
            );
          }

          const [products, catalog] = await Promise.all([
            productsResponse.json(),
            catalogResponse.json(),
          ]);
          if (active) {
            setSellerProducts(
              Array.isArray(products) ? (products as SellerProductItem[]) : [],
            );
            setSellerCatalog(
              Array.isArray(catalog?.items)
                ? (catalog.items as GlobalCatalogProduct[])
                : [],
            );
          }
        } else {
          setSellerProducts([]);
          setSellerCatalog([]);
        }
      } catch (cause) {
        if (active) {
          setSellerError(
            cause instanceof Error
              ? cause.message
              : "Não foi possível carregar a área do vendedor.",
          );
        }
      } finally {
        if (active) setSellerLoading(false);
      }
    }

    void loadSellerWorkspace();
    return () => {
      active = false;
    };
  }, [authToken, authUser?.roles.join("|")]);

  async function requestOtp() {
    setAuthBusy(true);
    setAuthError(null);
    setAuthMessage(null);

    try {
      if (authMode === "REGISTER" && authName.trim().length < 2) {
        throw new Error("Indique o seu nome para criar a conta.");
      }

      const response = await fetch(apiUrl("/auth/otp/request"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          phone: authPhone,
          purpose: authMode,
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(
          message || "Não foi possível pedir o código de confirmação.",
        );
      }

      setOtpRequested(true);
      if (authMode === "REGISTER") {
        const returnedCode =
          __DEV__ &&
          typeof payload?.developmentCode === "string" &&
          /^\d{6}$/.test(payload.developmentCode)
            ? payload.developmentCode
            : null;
        setDevelopmentOtpCode(returnedCode);
        setOtpCode(returnedCode ?? "");
        setOtpResendAt(Date.now() + OTP_RESEND_COOLDOWN_MS);
        setAuthMessage(null);
      } else {
        setAuthMessage(
          payload?.developmentCode
            ? "Código de desenvolvimento: " + payload.developmentCode
            : payload?.message ||
                "Código solicitado. Verifique as suas mensagens.",
        );
      }
    } catch (cause) {
      setAuthError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível pedir o código.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function verifyOtp() {
    setAuthBusy(true);
    setAuthError(null);

    try {
      const response = await fetch(apiUrl("/auth/otp/verify"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          phone: authPhone,
          purpose: authMode,
          code: otpCode,
          ...(authMode === "REGISTER" ? { name: authName.trim() } : {}),
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(message || "O código não foi aceite.");
      }

      if (typeof payload?.accessToken !== "string" || !payload?.user) {
        throw new Error("A API não devolveu uma sessão válida.");
      }

      try {
        await SecureStore.setItemAsync(AUTH_TOKEN_KEY, payload.accessToken);
      } catch {
        await fetch(apiUrl("/auth/logout"), {
          method: "POST",
          headers: { Authorization: "Bearer " + payload.accessToken },
        }).catch(() => undefined);
        throw new Error(
          "Não foi possível guardar a sessão no armazenamento seguro do dispositivo.",
        );
      }

      setAuthToken(payload.accessToken);
      setAuthUser(payload.user as SessionUser);
      setOtpRequested(false);
      setOtpCode("");
      setDevelopmentOtpCode(null);
      setOtpResendAt(null);
      setAuthMessage(null);
      setAuthPhone(payload.user.phone || authPhone);
    } catch (cause) {
      setAuthError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível validar o código.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    setAuthBusy(true);
    try {
      if (authToken) {
        await fetch(apiUrl("/auth/logout"), {
          method: "POST",
          headers: { Authorization: "Bearer " + authToken },
        });
      }
    } catch {
      // The local credential is removed even when the API is temporarily offline.
    } finally {
      await SecureStore.deleteItemAsync(AUTH_TOKEN_KEY).catch(() => undefined);
      setAuthToken(null);
      setAuthUser(null);
      setSellerProfile(null);
      setSellerProducts([]);
      setAuthMode("LOGIN");
      setOtpRequested(false);
      setOtpCode("");
      setDevelopmentOtpCode(null);
      setOtpResendAt(null);
      setAuthMessage(null);
      setAuthError(null);
      setAuthBusy(false);
    }
  }

  async function submitSellerApplication() {
    if (!authToken) return;
    setAuthBusy(true);
    setSellerError(null);

    try {
      const response = await fetch(apiUrl("/seller/onboarding"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ businessName: sellerApplicationName.trim() }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(message || "Não foi possível submeter a candidatura.");
      }

      setSellerProfile(payload as SellerProfile);
      setAuthUser((current) =>
        current
          ? {
              ...current,
              roles: Array.from(new Set([...current.roles, "SELLER"])),
            }
          : current,
      );
      setSellerApplicationName("");
    } catch (cause) {
      setSellerError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível submeter a candidatura.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function addSellerProduct() {
    if (!authToken || !sellerProfile?.approved) return;
    const price = newSellerPrice.trim();

    if (!selectedCatalogProductId) {
      setSellerError("Seleccione um produto do catálogo global.");
      return;
    }
    if (!isPositivePrice(price)) {
      setSellerError("Indique um preço válido e superior a zero em Kz.");
      return;
    }

    setAuthBusy(true);
    setSellerError(null);

    try {
      const response = await fetch(apiUrl("/seller/products"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: "Bearer " + authToken,
        },
        body: JSON.stringify({ productId: selectedCatalogProductId, price }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(
          message || "Não foi possível associar o produto ao estabelecimento.",
        );
      }

      const productsResponse = await fetch(apiUrl("/seller/products"), {
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + authToken,
        },
      });
      if (!productsResponse.ok) {
        throw new Error(
          "O produto foi associado, mas não foi possível actualizar a lista.",
        );
      }
      const products = await productsResponse.json();
      setSellerProducts(
        Array.isArray(products) ? (products as SellerProductItem[]) : [],
      );
      setSelectedCatalogProductId("");
      setNewSellerPrice("");
    } catch (cause) {
      setSellerError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível associar o produto.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function updateSellerPrice(item: SellerProductItem) {
    if (!authToken) return;
    const price = (priceDrafts[item.id] || "").trim();

    if (!isPositivePrice(price)) {
      setSellerError("Indique um preço válido e superior a zero em Kz.");
      return;
    }

    setAuthBusy(true);
    setSellerError(null);

    try {
      const response = await fetch(
        apiUrl("/seller/products/" + encodeURIComponent(item.id) + "/price"),
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: "Bearer " + authToken,
          },
          body: JSON.stringify({ price }),
        },
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(message || "Não foi possível actualizar o preço.");
      }

      setSellerProducts((current) =>
        current.map((product) =>
          product.id === item.id
            ? { ...product, price: payload.price }
            : product,
        ),
      );
      setPriceDrafts((current) => ({ ...current, [item.id]: "" }));
    } catch (cause) {
      setSellerError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível actualizar o preço.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  async function adjustSellerStock(item: SellerProductItem) {
    if (!authToken) return;
    const quantity = Number(stockDrafts[item.id]);

    if (!Number.isSafeInteger(quantity) || quantity === 0) {
      setSellerError("Indique uma quantidade inteira diferente de zero.");
      return;
    }

    const reason = (stockReasons[item.id] || "").trim();
    if (reason.length < 3) {
      setSellerError("Indique o motivo do movimento de stock.");
      return;
    }

    setAuthBusy(true);
    setSellerError(null);

    try {
      const response = await fetch(
        apiUrl("/seller/products/" + encodeURIComponent(item.id) + "/stock"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: "Bearer " + authToken,
          },
          body: JSON.stringify({ quantity, reason }),
        },
      );

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = Array.isArray(payload?.message)
          ? payload.message.join(" ")
          : payload?.message;
        throw new Error(message || "Não foi possível actualizar o stock.");
      }

      setStockDrafts((current) => ({ ...current, [item.id]: "" }));
      setStockReasons((current) => ({ ...current, [item.id]: "" }));

      const productsResponse = await fetch(apiUrl("/seller/products"), {
        headers: {
          Accept: "application/json",
          Authorization: "Bearer " + authToken,
        },
      });
      if (productsResponse.ok) {
        const products = await productsResponse.json();
        if (Array.isArray(products))
          setSellerProducts(products as SellerProductItem[]);
      }
    } catch (cause) {
      setSellerError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível actualizar o stock.",
      );
    } finally {
      setAuthBusy(false);
    }
  }

  const filteredSellers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-AO");
    if (!term) return sellers;

    return sellers.filter((seller) => {
      const sellerMatches = seller.name
        .toLocaleLowerCase("pt-AO")
        .includes(term);
      const productMatches = seller.products.some((product) =>
        product.name.toLocaleLowerCase("pt-AO").includes(term),
      );
      return sellerMatches || productMatches;
    });
  }, [sellers, search]);

  const availableCatalogProducts = useMemo(
    () =>
      sellerCatalog.filter(
        (product) =>
          !sellerProducts.some((item) => item.productId === product.id),
      ),
    [sellerCatalog, sellerProducts],
  );

  const refresh = () => {
    setRefreshing(true);
    setRefreshKey((current) => current + 1);
  };

  const isRegistrationScreen =
    activeTab === "profile" &&
    !authRestoring &&
    !authToken &&
    !authUser &&
    authMode === "REGISTER";
  const canRequestRegistrationCode =
    !authBusy && authName.trim().length >= 2 && authPhone.trim().length >= 9;
  const canVerifyRegistrationCode = !authBusy && /^\d{6}$/.test(otpCode);

  return (
    <SafeAreaView
      style={[
        styles.safeArea,
        isRegistrationScreen && styles.registrationSafeArea,
      ]}
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoidingView}
        behavior={
          isRegistrationScreen
            ? Platform.OS === "ios"
              ? "padding"
              : "height"
            : undefined
        }
      >
        <View
          style={[styles.page, isRegistrationScreen && styles.registrationPage]}
        >
          {isRegistrationScreen ? (
            <View style={styles.registrationHeader}>
              <View style={styles.registrationHeaderStart}>
                {otpRequested ? (
                  <Pressable
                    onPress={() => {
                      setOtpRequested(false);
                      setOtpCode("");
                      setDevelopmentOtpCode(null);
                      setOtpResendAt(null);
                      setAuthError(null);
                      setAuthMessage(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Voltar à criação de conta"
                  >
                    <View style={styles.registrationBackButton}>
                      <Text style={styles.registrationBackArrow}>←</Text>
                    </View>
                  </Pressable>
                ) : null}
                <Pressable
                  onPress={() => setActiveTab("home")}
                  accessibilityRole="button"
                  accessibilityLabel="Voltar ao marketplace"
                >
                  <Text style={styles.registrationBrand}>Gás Express</Text>
                </Pressable>
              </View>
              <View style={styles.registrationHeaderMeta}>
                <View
                  style={styles.registrationMenuMark}
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                >
                  <View style={styles.registrationMenuLine} />
                  <View style={styles.registrationMenuLine} />
                  <View style={styles.registrationMenuLine} />
                </View>
                <Text style={styles.registrationAudience}>CLIENTE</Text>
              </View>
            </View>
          ) : null}
          <ScrollView
            contentContainerStyle={[
              styles.container,
              isRegistrationScreen && styles.registrationContent,
            ]}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              isRegistrationScreen ? undefined : (
                <RefreshControl refreshing={refreshing} onRefresh={refresh} />
              )
            }
          >
            {!isRegistrationScreen ? (
              <View style={styles.header}>
                <View>
                  <Text style={styles.brand}>GÁS EXPRESS</Text>
                  <Text style={styles.location}>
                    Marketplace de gás · Angola
                  </Text>
                </View>
                <View style={styles.headerMark}>
                  <Text style={styles.headerMarkText}>G</Text>
                </View>
              </View>
            ) : null}

            {activeTab === "home" ? (
              <>
                <View style={styles.hero}>
                  <Text style={styles.heroEyebrow}>GÁS DE COZINHA</Text>
                  <Text style={styles.heroTitle}>
                    Encontre vendedores disponíveis.
                  </Text>
                  <Text style={styles.heroDescription}>
                    Consulte produtos e preços publicados pelos vendedores
                    aprovados.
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
                    <Pressable
                      onPress={() => setSearch("")}
                      accessibilityLabel="Limpar pesquisa"
                    >
                      <Text style={styles.clearSearch}>Limpar</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.sectionHeader}>
                  <View>
                    <Text style={styles.sectionTitle}>
                      Vendedores aprovados
                    </Text>
                    <Text style={styles.sectionSubtitle}>
                      {loading
                        ? "A consultar marketplace…"
                        : `${filteredSellers.length} resultado(s)`}
                    </Text>
                  </View>
                  <Pressable
                    onPress={refresh}
                    style={styles.refreshButton}
                    accessibilityRole="button"
                  >
                    <Text style={styles.refreshText}>Actualizar</Text>
                  </Pressable>
                </View>

                {loading ? (
                  <View style={styles.statePanel}>
                    <ActivityIndicator size="large" color="#f47b20" />
                    <Text style={styles.stateText}>
                      A carregar vendedores e produtos…
                    </Text>
                  </View>
                ) : error ? (
                  <View style={styles.errorPanel}>
                    <Text style={styles.errorTitle}>
                      Não foi possível carregar o marketplace
                    </Text>
                    <Text style={styles.errorText}>{error}</Text>
                    <Text style={styles.errorHint}>
                      Confirme se a API está activa e se
                      EXPO_PUBLIC_API_BASE_URL aponta para o endereço correcto.
                    </Text>
                    <Pressable onPress={refresh} style={styles.retryButton}>
                      <Text style={styles.retryButtonText}>
                        Tentar novamente
                      </Text>
                    </Pressable>
                  </View>
                ) : filteredSellers.length === 0 ? (
                  <View style={styles.statePanel}>
                    <Text style={styles.emptyTitle}>
                      {search
                        ? "Nenhum resultado encontrado"
                        : "Ainda não há vendedores disponíveis"}
                    </Text>
                    <Text style={styles.stateText}>
                      {search
                        ? "Experimente pesquisar por outro nome de vendedor ou produto."
                        : "Os vendedores aprovados e os seus produtos aparecerão aqui quando forem registados."}
                    </Text>
                  </View>
                ) : (
                  filteredSellers.map((seller) => (
                    <SellerCard key={seller.id} seller={seller} />
                  ))
                )}
              </>
            ) : activeTab === "orders" ? (
              <InformationPanel
                title="Os seus pedidos"
                description="O histórico e o acompanhamento de encomendas serão activados depois de concluirmos a autenticação e o registo transaccional dos pedidos."
              />
            ) : isRegistrationScreen ? (
              <View style={styles.registrationBody}>
                <Text style={styles.registrationEyebrow}>ACESSO</Text>
                <Text
                  style={styles.registrationTitle}
                  accessibilityRole="header"
                >
                  {otpRequested ? "Confirma o número" : "Cria a tua conta"}
                </Text>
                <Text style={styles.registrationDescription}>
                  {otpRequested
                    ? `Introduz o código enviado para ${maskAngolanPhone(authPhone)}.`
                    : "Recebe um código por SMS para confirmar o número."}
                </Text>

                {!otpRequested ? (
                  <View style={styles.registrationHero}>
                    <View style={styles.registrationHeroCopy}>
                      <Text style={styles.registrationHeroEyebrow}>
                        GÁS EXPRESS ANGOLA
                      </Text>
                      <Text style={styles.registrationHeroTitle}>
                        O gás vai até ti.
                      </Text>
                      <Text style={styles.registrationHeroDescription}>
                        Encomenda a postos da tua zona.
                      </Text>
                    </View>
                    <View
                      style={styles.registrationIllustration}
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                    >
                      <View style={styles.registrationIllustrationRing} />
                      <View style={styles.registrationBottle}>
                        <View style={styles.registrationBottleNeck} />
                        <View style={styles.registrationBottleGuard} />
                        <View style={styles.registrationBottleBand} />
                        <View style={styles.registrationBottleDrop} />
                      </View>
                    </View>
                  </View>
                ) : null}

                {otpRequested ? (
                  <>
                    <View style={styles.registrationField}>
                      <Text style={styles.registrationFieldLabel}>
                        {developmentOtpCode
                          ? "Código de demonstração"
                          : "Código de confirmação"}
                      </Text>
                      {developmentOtpCode ? (
                        <Text
                          style={styles.registrationDemoCode}
                          accessibilityLabel={`Código de demonstração ${developmentOtpCode.split("").join(" ")}`}
                        >
                          {developmentOtpCode.split("").join(" ")}
                        </Text>
                      ) : (
                        <TextInput
                          value={otpCode}
                          onChangeText={setOtpCode}
                          placeholder="Código de 6 dígitos"
                          placeholderTextColor="#536B84"
                          keyboardType="number-pad"
                          autoComplete="one-time-code"
                          textContentType="oneTimeCode"
                          maxLength={6}
                          style={styles.registrationFieldInput}
                          accessibilityLabel="Código de confirmação de seis dígitos"
                        />
                      )}
                    </View>
                    <View style={styles.registrationResendNotice}>
                      {otpResendCountdownSeconds > 0 ? (
                        <Text
                          style={styles.registrationResendTitle}
                          accessibilityLabel={`Reenvio disponível em ${formatCountdown(otpResendCountdownSeconds)}`}
                        >
                          Reenvio disponível em{" "}
                          {formatCountdown(otpResendCountdownSeconds)}
                        </Text>
                      ) : (
                        <Pressable
                          onPress={requestOtp}
                          disabled={authBusy}
                          accessibilityRole="button"
                          accessibilityState={{ disabled: authBusy }}
                        >
                          <Text style={styles.registrationResendTitle}>
                            {authBusy
                              ? "A pedir novo código…"
                              : "Reenviar código"}
                          </Text>
                        </Pressable>
                      )}
                      <Text style={styles.registrationResendDescription}>
                        Não partilhes o código com ninguém.
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.registrationField}>
                      <Text style={styles.registrationFieldLabel}>Nome</Text>
                      <TextInput
                        value={authName}
                        onChangeText={setAuthName}
                        placeholder="Ana Manuel"
                        placeholderTextColor="#536B84"
                        autoComplete="name"
                        textContentType="name"
                        returnKeyType="next"
                        maxLength={80}
                        style={styles.registrationFieldInput}
                        accessibilityLabel="Nome completo"
                      />
                    </View>
                    <View style={styles.registrationField}>
                      <Text style={styles.registrationFieldLabel}>
                        Número de telefone
                      </Text>
                      <TextInput
                        value={authPhone}
                        onChangeText={setAuthPhone}
                        placeholder="+244 9XX XXX XXX"
                        placeholderTextColor="#536B84"
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        returnKeyType="done"
                        style={styles.registrationFieldInput}
                        accessibilityLabel="Número de telefone angolano"
                      />
                    </View>
                  </>
                )}

                {!otpRequested && authMessage ? (
                  <Text
                    style={styles.registrationSuccess}
                    accessibilityLiveRegion="polite"
                  >
                    {authMessage}
                  </Text>
                ) : null}
                {authError ? (
                  <Text
                    style={styles.registrationError}
                    accessibilityLiveRegion="assertive"
                  >
                    {authError}
                  </Text>
                ) : null}
              </View>
            ) : (
              <View style={styles.profileContainer}>
                {authRestoring ? (
                  <View style={styles.statePanel}>
                    <ActivityIndicator size="large" color="#f47b20" />
                    <Text style={styles.stateText}>
                      A validar a sessão guardada…
                    </Text>
                  </View>
                ) : authUser && authToken ? (
                  <>
                    <View style={styles.profileCard}>
                      <Text style={styles.profileEyebrow}>A SUA CONTA</Text>
                      <Text style={styles.profileName}>
                        {authUser.name || "Utilizador Gás Express"}
                      </Text>
                      <Text style={styles.profilePhone}>{authUser.phone}</Text>
                      <View style={styles.roleChips}>
                        {authUser.roles.map((role) => (
                          <View key={role} style={styles.roleChip}>
                            <Text style={styles.roleChipText}>{role}</Text>
                          </View>
                        ))}
                      </View>
                      <Pressable
                        onPress={logout}
                        disabled={authBusy}
                        style={[
                          styles.secondaryButton,
                          authBusy && styles.buttonDisabled,
                        ]}
                      >
                        <Text style={styles.secondaryButtonText}>
                          {authBusy ? "A terminar sessão…" : "Terminar sessão"}
                        </Text>
                      </Pressable>
                    </View>

                    {authUser.roles.includes("SELLER") ? (
                      <View style={styles.profileCard}>
                        <Text style={styles.sectionTitle}>
                          Área do vendedor
                        </Text>
                        {sellerLoading ? (
                          <View style={styles.inlineLoading}>
                            <ActivityIndicator color="#f47b20" />
                            <Text style={styles.stateText}>
                              A carregar o estabelecimento…
                            </Text>
                          </View>
                        ) : sellerError ? (
                          <Text style={styles.formError}>{sellerError}</Text>
                        ) : sellerProfile?.approved ? (
                          <>
                            <Text style={styles.profileName}>
                              {sellerProfile.businessName}
                            </Text>
                            <Text style={styles.approvedStatus}>
                              Estabelecimento aprovado
                            </Text>
                            <Text style={styles.sectionSubtitle}>
                              {sellerProducts.length} produto(s) associado(s)
                            </Text>

                            <View style={styles.managedProduct}>
                              <Text style={styles.sectionTitle}>
                                Adicionar produto
                              </Text>
                              <Text style={styles.formHint}>
                                Seleccione um artigo do catálogo global e defina
                                o preço praticado pelo seu estabelecimento.
                              </Text>
                              {availableCatalogProducts.length === 0 ? (
                                <Text style={styles.formHint}>
                                  O catálogo global ainda não tem produtos
                                  activos. Contacte a administração para os
                                  cadastrar.
                                </Text>
                              ) : (
                                availableCatalogProducts.map((product) => (
                                  <Pressable
                                    key={product.id}
                                    onPress={() =>
                                      setSelectedCatalogProductId(product.id)
                                    }
                                    style={[
                                      styles.catalogChoice,
                                      selectedCatalogProductId === product.id &&
                                        styles.catalogChoiceSelected,
                                    ]}
                                    accessibilityRole="radio"
                                    accessibilityState={{
                                      selected:
                                        selectedCatalogProductId === product.id,
                                    }}
                                  >
                                    <View style={styles.productCopy}>
                                      <Text style={styles.productName}>
                                        {product.name}
                                      </Text>
                                      <Text style={styles.productStock}>
                                        {product.capacityKg} kg
                                      </Text>
                                    </View>
                                    <Text style={styles.catalogChoiceMark}>
                                      {selectedCatalogProductId === product.id
                                        ? "Seleccionado"
                                        : "Seleccionar"}
                                    </Text>
                                  </Pressable>
                                ))
                              )}
                              <TextInput
                                value={newSellerPrice}
                                onChangeText={setNewSellerPrice}
                                keyboardType="decimal-pad"
                                placeholder="Preço de venda em Kz (ex.: 12500)"
                                placeholderTextColor="#8994a5"
                                style={styles.formInput}
                              />
                              <Pressable
                                onPress={addSellerProduct}
                                disabled={
                                  authBusy ||
                                  availableCatalogProducts.length === 0
                                }
                                style={[
                                  styles.primaryButton,
                                  (authBusy ||
                                    availableCatalogProducts.length === 0) &&
                                    styles.buttonDisabled,
                                ]}
                              >
                                <Text style={styles.primaryButtonText}>
                                  {authBusy
                                    ? "A guardar…"
                                    : "Associar produto ao estabelecimento"}
                                </Text>
                              </Pressable>
                            </View>

                            {sellerProducts.map((item) => (
                              <View key={item.id} style={styles.managedProduct}>
                                <View style={styles.managedProductHeader}>
                                  <View style={styles.productCopy}>
                                    <Text style={styles.productName}>
                                      {item.name} · {item.capacityKg} kg
                                    </Text>
                                    <Text style={styles.productStock}>
                                      Stock físico: {item.stock.physical} ·
                                      Reservado: {item.stock.reserved}
                                    </Text>
                                    <Text style={styles.productStock}>
                                      Disponível: {item.stock.available}
                                    </Text>
                                  </View>
                                  <Text style={styles.productPrice}>
                                    {formatKz(item.price)}
                                  </Text>
                                </View>
                                <TextInput
                                  value={priceDrafts[item.id] || ""}
                                  onChangeText={(value) =>
                                    setPriceDrafts((current) => ({
                                      ...current,
                                      [item.id]: value,
                                    }))
                                  }
                                  keyboardType="decimal-pad"
                                  placeholder="Novo preço de venda em Kz"
                                  placeholderTextColor="#8994a5"
                                  style={styles.formInput}
                                />
                                <Pressable
                                  onPress={() => updateSellerPrice(item)}
                                  disabled={authBusy}
                                  style={[
                                    styles.secondaryButton,
                                    authBusy && styles.buttonDisabled,
                                  ]}
                                >
                                  <Text style={styles.secondaryButtonText}>
                                    Actualizar preço
                                  </Text>
                                </Pressable>
                                <TextInput
                                  value={stockDrafts[item.id] || ""}
                                  onChangeText={(value) =>
                                    setStockDrafts((current) => ({
                                      ...current,
                                      [item.id]: value,
                                    }))
                                  }
                                  keyboardType="numbers-and-punctuation"
                                  placeholder="Quantidade (+ entrada / - saída)"
                                  placeholderTextColor="#8994a5"
                                  style={styles.formInput}
                                />
                                <TextInput
                                  value={stockReasons[item.id] || ""}
                                  onChangeText={(value) =>
                                    setStockReasons((current) => ({
                                      ...current,
                                      [item.id]: value,
                                    }))
                                  }
                                  placeholder="Motivo do movimento"
                                  placeholderTextColor="#8994a5"
                                  style={styles.formInput}
                                />
                                <Pressable
                                  onPress={() => adjustSellerStock(item)}
                                  disabled={authBusy}
                                  style={[
                                    styles.primaryButton,
                                    authBusy && styles.buttonDisabled,
                                  ]}
                                >
                                  <Text style={styles.primaryButtonText}>
                                    Registar movimento de stock
                                  </Text>
                                </Pressable>
                              </View>
                            ))}
                            {sellerProducts.length === 0 ? (
                              <Text style={styles.formHint}>
                                Ainda não existem produtos associados ao
                                estabelecimento.
                              </Text>
                            ) : null}
                          </>
                        ) : (
                          <>
                            <Text style={styles.pendingStatus}>
                              Candidatura em análise
                            </Text>
                            <Text style={styles.formHint}>
                              O estabelecimento ainda aguarda aprovação
                              administrativa. A gestão de catálogo e stock só
                              fica disponível depois da aprovação.
                            </Text>
                          </>
                        )}
                      </View>
                    ) : (
                      <View style={styles.profileCard}>
                        <Text style={styles.sectionTitle}>
                          Tornar-se vendedor
                        </Text>
                        <Text style={styles.formHint}>
                          Submeta os dados do estabelecimento. A equipa
                          administrativa irá validar a candidatura antes de
                          activar a gestão de produtos e stock.
                        </Text>
                        <TextInput
                          value={sellerApplicationName}
                          onChangeText={setSellerApplicationName}
                          placeholder="Nome do estabelecimento"
                          placeholderTextColor="#8994a5"
                          style={styles.formInput}
                          maxLength={120}
                        />
                        <Pressable
                          onPress={submitSellerApplication}
                          disabled={
                            authBusy || sellerApplicationName.trim().length < 2
                          }
                          style={[
                            styles.primaryButton,
                            (authBusy ||
                              sellerApplicationName.trim().length < 2) &&
                              styles.buttonDisabled,
                          ]}
                        >
                          <Text style={styles.primaryButtonText}>
                            {authBusy ? "A submeter…" : "Submeter candidatura"}
                          </Text>
                        </Pressable>
                        {sellerError ? (
                          <Text style={styles.formError}>{sellerError}</Text>
                        ) : null}
                      </View>
                    )}
                  </>
                ) : (
                  <View style={styles.profileCard}>
                    <Text style={styles.profileEyebrow}>ACESSO SEGURO</Text>
                    <Text style={styles.sectionTitle}>
                      {otpRequested
                        ? "Confirmar número"
                        : "Entrar ou criar conta"}
                    </Text>
                    {!otpRequested ? (
                      <>
                        <View style={styles.authModeRow}>
                          <Pressable
                            onPress={() => {
                              setAuthMode("LOGIN");
                              setAuthError(null);
                              setAuthMessage(null);
                            }}
                            style={[
                              styles.authModeButton,
                              authMode === "LOGIN" &&
                                styles.authModeButtonActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.authModeText,
                                authMode === "LOGIN" &&
                                  styles.authModeTextActive,
                              ]}
                            >
                              Entrar
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              setAuthMode("REGISTER");
                              setAuthError(null);
                              setAuthMessage(null);
                            }}
                            style={[
                              styles.authModeButton,
                              authMode === "REGISTER" &&
                                styles.authModeButtonActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.authModeText,
                                authMode === "REGISTER" &&
                                  styles.authModeTextActive,
                              ]}
                            >
                              Criar conta
                            </Text>
                          </Pressable>
                        </View>
                        {authMode === "REGISTER" ? (
                          <TextInput
                            value={authName}
                            onChangeText={setAuthName}
                            placeholder="Nome completo"
                            placeholderTextColor="#8994a5"
                            style={styles.formInput}
                            maxLength={80}
                          />
                        ) : null}
                        <TextInput
                          value={authPhone}
                          onChangeText={setAuthPhone}
                          placeholder="Telefone (ex.: 923456789)"
                          placeholderTextColor="#8994a5"
                          keyboardType="phone-pad"
                          autoCapitalize="none"
                          style={styles.formInput}
                        />
                        <Pressable
                          onPress={requestOtp}
                          disabled={authBusy || authPhone.trim().length < 9}
                          style={[
                            styles.primaryButton,
                            (authBusy || authPhone.trim().length < 9) &&
                              styles.buttonDisabled,
                          ]}
                        >
                          <Text style={styles.primaryButtonText}>
                            {authBusy
                              ? "A pedir código…"
                              : "Enviar código de confirmação"}
                          </Text>
                        </Pressable>
                        <Text style={styles.formHint}>
                          O código será enviado quando o serviço SMS estiver
                          configurado. Em desenvolvimento, a API pode devolver
                          um código de teste.
                        </Text>
                      </>
                    ) : (
                      <>
                        <Text style={styles.formHint}>
                          Enviámos um pedido de confirmação para {authPhone}. O
                          código tem validade limitada.
                        </Text>
                        <TextInput
                          value={otpCode}
                          onChangeText={setOtpCode}
                          placeholder="Código de 6 dígitos"
                          placeholderTextColor="#8994a5"
                          keyboardType="number-pad"
                          maxLength={6}
                          style={styles.formInput}
                        />
                        <Pressable
                          onPress={verifyOtp}
                          disabled={authBusy || !/^\d{6}$/.test(otpCode)}
                          style={[
                            styles.primaryButton,
                            (authBusy || !/^\d{6}$/.test(otpCode)) &&
                              styles.buttonDisabled,
                          ]}
                        >
                          <Text style={styles.primaryButtonText}>
                            {authBusy ? "A validar…" : "Confirmar e entrar"}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            setOtpRequested(false);
                            setOtpCode("");
                            setAuthError(null);
                            setAuthMessage(null);
                          }}
                          style={styles.secondaryButton}
                        >
                          <Text style={styles.secondaryButtonText}>
                            Alterar telefone ou modo de acesso
                          </Text>
                        </Pressable>
                      </>
                    )}
                    {authMessage ? (
                      <Text style={styles.formSuccess}>{authMessage}</Text>
                    ) : null}
                    {authError ? (
                      <Text style={styles.formError}>{authError}</Text>
                    ) : null}
                  </View>
                )}
              </View>
            )}
          </ScrollView>
          {isRegistrationScreen ? (
            <View style={styles.registrationFooter}>
              <Pressable
                onPress={otpRequested ? verifyOtp : requestOtp}
                disabled={
                  otpRequested
                    ? !canVerifyRegistrationCode
                    : !canRequestRegistrationCode
                }
                style={[
                  styles.registrationPrimaryButton,
                  (otpRequested
                    ? !canVerifyRegistrationCode
                    : !canRequestRegistrationCode) &&
                    styles.registrationButtonDisabled,
                ]}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: otpRequested
                    ? !canVerifyRegistrationCode
                    : !canRequestRegistrationCode,
                }}
              >
                <Text style={styles.registrationPrimaryButtonText}>
                  {authBusy
                    ? otpRequested
                      ? "A validar…"
                      : "A pedir código…"
                    : otpRequested
                      ? "Confirmar código"
                      : "Enviar código"}
                </Text>
              </Pressable>
              {!otpRequested ? (
                <Pressable
                  onPress={() => {
                    setAuthMode("LOGIN");
                    setAuthError(null);
                    setAuthMessage(null);
                  }}
                  style={styles.registrationSecondaryButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.registrationSecondaryButtonText}>
                    Já tenho conta
                  </Text>
                </Pressable>
              ) : null}
              {__DEV__ ? (
                <Text style={styles.registrationFootnote}>
                  DEMONSTRAÇÃO · DADOS FICTÍCIOS
                </Text>
              ) : null}
            </View>
          ) : (
            <View style={styles.bottomNav}>
              <NavItem
                label="Início"
                active={activeTab === "home"}
                onPress={() => setActiveTab("home")}
              />
              <NavItem
                label="Pedidos"
                active={activeTab === "orders"}
                onPress={() => setActiveTab("orders")}
              />
              <NavItem
                label="Perfil"
                active={activeTab === "profile"}
                onPress={() => setActiveTab("profile")}
              />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
      <View
        style={[styles.navIndicator, active && styles.navIndicatorActive]}
      />
      <Text style={[styles.navText, active && styles.navTextActive]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  keyboardAvoidingView: { flex: 1 },
  registrationSafeArea: { backgroundColor: "#fff" },
  registrationPage: { backgroundColor: "#f4f7fb" },
  registrationHeader: {
    minHeight: 61,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 20,
  },
  registrationHeaderStart: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  registrationBackButton: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f4f7fb",
    borderRadius: 13,
  },
  registrationBackArrow: {
    color: "#173650",
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "700",
  },
  registrationBrand: {
    color: "#183f61",
    fontSize: 18,
    fontWeight: "800",
  },
  registrationHeaderMeta: { alignItems: "flex-end", gap: 7 },
  registrationMenuMark: { flexDirection: "row", gap: 7 },
  registrationMenuLine: {
    width: 10,
    height: 3,
    borderRadius: 2,
    backgroundColor: "#203a56",
  },
  registrationAudience: {
    color: "#095bbd",
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  registrationContent: {
    flexGrow: 1,
    paddingTop: 19,
    paddingBottom: 22,
  },
  registrationBody: { flexGrow: 1 },
  registrationEyebrow: {
    color: "#095bbd",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.55,
  },
  registrationTitle: {
    color: "#173650",
    fontSize: 29,
    lineHeight: 35,
    fontWeight: "800",
    marginTop: 3,
  },
  registrationDescription: {
    color: "#4b647e",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  registrationHero: {
    minHeight: 161,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: "#123b5d",
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 16,
    marginTop: 12,
    overflow: "hidden",
  },
  registrationHeroCopy: { flex: 1, minWidth: 0 },
  registrationHeroEyebrow: {
    color: "#c5d8e9",
    fontSize: 9,
    lineHeight: 13,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  registrationHeroTitle: {
    color: "#fff",
    fontSize: 33,
    lineHeight: 36,
    fontWeight: "900",
    marginTop: 8,
  },
  registrationHeroDescription: {
    color: "#f4f8fc",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 7,
  },
  registrationIllustration: {
    width: 94,
    height: 94,
    flexShrink: 0,
    borderRadius: 47,
    backgroundColor: "#285575",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  registrationIllustrationRing: {
    position: "absolute",
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#76a8cf",
  },
  registrationBottle: {
    width: 40,
    height: 49,
    borderRadius: 7,
    backgroundColor: "#3d9cf0",
    alignItems: "center",
    justifyContent: "flex-end",
    marginTop: 8,
  },
  registrationBottleNeck: {
    position: "absolute",
    top: -10,
    width: 12,
    height: 7,
    borderRadius: 1,
    backgroundColor: "#e1f1ff",
  },
  registrationBottleGuard: {
    position: "absolute",
    top: -5,
    width: 25,
    height: 10,
    borderRadius: 2,
    backgroundColor: "#b9e1ff",
  },
  registrationBottleBand: {
    width: 24,
    height: 3,
    backgroundColor: "#8bc9ff",
    marginBottom: 15,
  },
  registrationBottleDrop: {
    position: "absolute",
    bottom: 10,
    width: 10,
    height: 10,
    borderTopLeftRadius: 1,
    borderRadius: 6,
    backgroundColor: "#fff",
    transform: [{ rotate: "45deg" }],
  },
  registrationField: {
    minHeight: 74,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d8e3ee",
    borderRadius: 13,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 12,
  },
  registrationFieldLabel: {
    color: "#173650",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
  registrationFieldInput: {
    width: "100%",
    minHeight: 25,
    paddingVertical: 1,
    paddingHorizontal: 0,
    color: "#536b84",
    fontSize: 15,
    lineHeight: 21,
    textAlign: "center",
  },
  registrationFieldValue: {
    color: "#536b84",
    fontSize: 15,
    lineHeight: 21,
    marginTop: 3,
  },
  registrationDemoCode: {
    color: "#536b84",
    fontSize: 15,
    lineHeight: 21,
    letterSpacing: 7,
    marginTop: 3,
  },
  registrationResendNotice: {
    minHeight: 74,
    justifyContent: "center",
    backgroundColor: "#e8f2ff",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginTop: 12,
    gap: 5,
  },
  registrationResendTitle: {
    color: "#095bbd",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  registrationResendDescription: {
    color: "#095bbd",
    fontSize: 13,
    lineHeight: 18,
  },
  registrationSuccess: {
    color: "#177b50",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    textAlign: "center",
  },
  registrationError: {
    color: "#a13d2d",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    textAlign: "center",
  },
  registrationFooter: {
    gap: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 12,
  },
  registrationPrimaryButton: {
    minHeight: 50,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#095bbe",
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  registrationPrimaryButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
  },
  registrationButtonDisabled: { opacity: 0.5 },
  registrationSecondaryButton: {
    minHeight: 51,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#d8e3ee",
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  registrationSecondaryButtonText: {
    color: "#173650",
    fontSize: 13,
    fontWeight: "500",
  },
  registrationFootnote: {
    color: "#49627e",
    fontSize: 9,
    lineHeight: 13,
    fontWeight: "800",
    letterSpacing: 0.7,
    textAlign: "center",
    marginTop: 2,
  },
  safeArea: { flex: 1, backgroundColor: "#f5f7fb" },
  page: { flex: 1, backgroundColor: "#f5f7fb" },
  container: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 28 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  brand: {
    color: "#172234",
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  location: { color: "#798598", fontSize: 12, marginTop: 4 },
  headerMark: {
    height: 44,
    width: 44,
    borderRadius: 14,
    backgroundColor: "#172234",
    alignItems: "center",
    justifyContent: "center",
  },
  headerMarkText: { color: "#fff", fontSize: 22, fontWeight: "900" },
  hero: {
    backgroundColor: "#f47b20",
    borderRadius: 22,
    padding: 22,
    minHeight: 172,
    justifyContent: "center",
    overflow: "hidden",
  },
  heroEyebrow: {
    color: "#ffe6d4",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
  },
  heroTitle: {
    color: "#fff",
    fontSize: 27,
    fontWeight: "900",
    lineHeight: 33,
    marginTop: 8,
    maxWidth: 290,
  },
  heroDescription: {
    color: "#fff7f1",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 8,
    maxWidth: 300,
  },
  searchBox: {
    minHeight: 52,
    marginTop: 18,
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e9edf3",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
  },
  searchIcon: { fontSize: 22, color: "#8994a5", marginRight: 9 },
  searchInput: { flex: 1, color: "#172234", fontSize: 14, paddingVertical: 12 },
  clearSearch: {
    color: "#d66518",
    fontWeight: "800",
    fontSize: 11,
    paddingLeft: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 25,
    marginBottom: 12,
  },
  sectionTitle: { color: "#172234", fontSize: 18, fontWeight: "900" },
  sectionSubtitle: { color: "#8994a5", fontSize: 11, marginTop: 4 },
  refreshButton: {
    paddingVertical: 8,
    paddingHorizontal: 11,
    backgroundColor: "#fff1e7",
    borderRadius: 10,
  },
  refreshText: { color: "#d66518", fontSize: 11, fontWeight: "800" },
  sellerCard: {
    backgroundColor: "#fff",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#e9edf3",
    padding: 15,
    marginBottom: 12,
  },
  sellerHeader: { flexDirection: "row", alignItems: "center" },
  sellerMark: {
    height: 46,
    width: 46,
    borderRadius: 13,
    backgroundColor: "#fff1e7",
    alignItems: "center",
    justifyContent: "center",
  },
  sellerMarkText: { color: "#e66e1a", fontSize: 21, fontWeight: "900" },
  sellerHeading: { flex: 1, marginLeft: 11 },
  sellerName: { color: "#172234", fontSize: 15, fontWeight: "900" },
  sellerCaption: { color: "#8792a3", fontSize: 11, marginTop: 4 },
  approvedBadge: {
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: "#e8f7ef",
  },
  approvedText: { color: "#177b50", fontSize: 10, fontWeight: "800" },
  products: {
    marginTop: 14,
    borderTopWidth: 1,
    borderTopColor: "#f0f2f6",
    paddingTop: 4,
  },
  productLine: {
    minHeight: 47,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f3f5f8",
    gap: 10,
  },
  productCopy: { flex: 1 },
  productName: { color: "#273447", fontSize: 12, fontWeight: "700" },
  productStock: { color: "#19845b", fontSize: 10, marginTop: 4 },
  productPrice: { color: "#172234", fontSize: 12, fontWeight: "900" },
  emptyStock: {
    color: "#8792a3",
    fontSize: 12,
    paddingVertical: 12,
    lineHeight: 18,
  },
  statePanel: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#e9edf3",
    borderRadius: 16,
    padding: 22,
    alignItems: "center",
    marginTop: 6,
  },
  stateText: {
    color: "#7c8798",
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
    marginTop: 10,
  },
  emptyTitle: {
    color: "#172234",
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
  },
  errorPanel: {
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#f6d6cc",
    borderRadius: 16,
    padding: 18,
    marginTop: 6,
  },
  errorTitle: { color: "#9e341c", fontSize: 14, fontWeight: "900" },
  errorText: { color: "#6b7280", fontSize: 12, lineHeight: 18, marginTop: 8 },
  errorHint: { color: "#8994a5", fontSize: 11, lineHeight: 17, marginTop: 7 },
  retryButton: {
    marginTop: 15,
    backgroundColor: "#172234",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
  },
  retryButtonText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  informationPanel: {
    backgroundColor: "#fff",
    marginTop: 20,
    padding: 22,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e9edf3",
    alignItems: "center",
  },
  informationIcon: {
    height: 42,
    width: 42,
    borderRadius: 21,
    backgroundColor: "#fff1e7",
    alignItems: "center",
    justifyContent: "center",
  },
  informationIconText: { color: "#d66518", fontSize: 20, fontWeight: "900" },
  informationTitle: {
    color: "#172234",
    fontSize: 18,
    fontWeight: "900",
    textAlign: "center",
    marginTop: 15,
  },
  informationDescription: {
    color: "#758195",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 9,
  },
  bottomNav: {
    minHeight: 66,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "#e9edf3",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 12,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
  },
  navIndicator: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "transparent",
    marginBottom: 7,
  },
  navIndicatorActive: { width: 18, backgroundColor: "#f47b20" },
  navText: { color: "#9aa4b2", fontSize: 11, fontWeight: "600" },
  navTextActive: { color: "#172234", fontWeight: "900" },
  profileContainer: { gap: 14, marginTop: 10 },
  profileCard: {
    backgroundColor: "#fff",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#e9edf3",
    padding: 18,
  },
  profileEyebrow: {
    color: "#e66e1a",
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
  profileName: {
    color: "#172234",
    fontSize: 17,
    fontWeight: "900",
    marginTop: 9,
  },
  profilePhone: { color: "#8994a5", fontSize: 12, marginTop: 4 },
  roleChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginTop: 13,
    marginBottom: 13,
  },
  roleChip: {
    backgroundColor: "#f1f4f8",
    borderRadius: 9,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  roleChipText: { color: "#596579", fontSize: 10, fontWeight: "800" },
  authModeRow: {
    flexDirection: "row",
    backgroundColor: "#f1f4f8",
    borderRadius: 12,
    padding: 4,
    marginTop: 15,
    marginBottom: 13,
  },
  authModeButton: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 9,
  },
  authModeButtonActive: { backgroundColor: "#fff" },
  authModeText: { color: "#8994a5", fontSize: 12, fontWeight: "700" },
  authModeTextActive: { color: "#172234", fontWeight: "900" },
  formInput: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: "#e5eaf1",
    borderRadius: 11,
    paddingHorizontal: 13,
    color: "#172234",
    fontSize: 13,
    marginTop: 11,
    backgroundColor: "#fff",
  },
  primaryButton: {
    minHeight: 46,
    backgroundColor: "#172234",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 13,
  },
  primaryButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "900",
    textAlign: "center",
  },
  secondaryButton: {
    minHeight: 42,
    backgroundColor: "#f4f6f9",
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 9,
  },
  secondaryButtonText: {
    color: "#4e5b70",
    fontSize: 11,
    fontWeight: "800",
    textAlign: "center",
  },
  buttonDisabled: { opacity: 0.45 },
  formHint: { color: "#8994a5", fontSize: 11, lineHeight: 17, marginTop: 10 },
  formError: { color: "#b13c28", fontSize: 11, lineHeight: 17, marginTop: 10 },
  formSuccess: {
    color: "#177b50",
    fontSize: 11,
    lineHeight: 17,
    marginTop: 10,
    fontWeight: "700",
  },
  approvedStatus: {
    color: "#177b50",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 5,
  },
  pendingStatus: {
    color: "#a45a0a",
    fontSize: 13,
    fontWeight: "900",
    marginTop: 12,
  },
  inlineLoading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
  },
  managedProduct: {
    paddingTop: 13,
    marginTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#edf0f5",
  },
  managedProductHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  catalogChoice: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#e8edf3",
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginTop: 8,
  },
  catalogChoiceSelected: { borderColor: "#f47b20", backgroundColor: "#fff8f2" },
  catalogChoiceMark: { color: "#d66518", fontSize: 10, fontWeight: "800" },
});
