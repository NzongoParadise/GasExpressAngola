import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, TextStyle, View, ViewStyle } from 'react-native';

const sellers = [
  { name: 'Posto Central', distance: '1.2 km', status: 'Aberto', price: '10.000 Kz' },
  { name: 'Super Gás Talatona', distance: '3.8 km', status: 'Aberto', price: '10.500 Kz' },
];

export default function Home() {
  const [active, setActive] = useState<'customer' | 'seller' | 'courier' | 'admin'>('customer');
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View><Text style={styles.eyebrow}>ENTREGAR À MORADA</Text><Text style={styles.location}>Luanda, Angola ▾</Text></View>
        <Pressable style={styles.avatar}><Text style={styles.avatarText}>MC</Text></Pressable>
      </View>
      <View style={styles.search}><Text style={styles.searchIcon}>⌕</Text><TextInput placeholder="Pesquisar postos ou gás" placeholderTextColor="#98a2b3" style={styles.input}/></View>
      <View style={styles.roles}>
        {(['customer', 'seller', 'courier', 'admin'] as const).map((role) => (
          <Pressable key={role} onPress={() => setActive(role)} style={[styles.role, active === role && styles.roleActive]}>
            <Text style={[styles.roleText, active === role && styles.roleTextActive]}>{role === 'customer' ? 'Cliente' : role === 'seller' ? 'Vendedor' : role === 'courier' ? 'Entregador' : 'Admin'}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.hero}>
        <View style={styles.heroCopy}><Text style={styles.heroKicker}>ENTREGA RÁPIDA</Text><Text style={styles.heroTitle}>Gás ao seu alcance</Text><Text style={styles.heroText}>Encontre o vendedor mais próximo</Text></View>
        <View style={styles.bottle}><Text style={styles.bottleText}>GÁS</Text></View>
      </View>
      <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>Postos próximos</Text><Text style={styles.link}>Ver mapa</Text></View>
      {sellers.map((seller) => (
        <Pressable key={seller.name} style={styles.card}>
          <View style={styles.storeMark}><Text style={styles.storeMarkText}>G</Text></View>
          <View style={styles.storeInfo}><View style={styles.storeRow}><Text style={styles.storeName}>{seller.name}</Text><Text style={styles.open}>{seller.status}</Text></View><Text style={styles.distance}>{seller.distance} · Entrega disponível</Text><Text style={styles.price}>A partir de {seller.price}</Text></View>
        </Pressable>
      ))}
      <View style={styles.bottomNav}>{['Início','Pedidos','Carteira','Perfil'].map((item, i) => <Text key={item} style={[styles.navItem,i===0&&styles.navActive]}>{item}</Text>)}</View>
    </ScrollView>
  );
}

const styles: Record<string, ViewStyle & TextStyle> = {
  page:{flex:1,backgroundColor:'#f7f8fb'},container:{paddingTop:54,paddingHorizontal:20,paddingBottom:30},
  header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},eyebrow:{fontSize:10,color:'#f47b20',fontWeight:'800',letterSpacing:1},location:{fontSize:16,fontWeight:'800',marginTop:4},
  avatar:{width:42,height:42,borderRadius:21,backgroundColor:'#172234',alignItems:'center',justifyContent:'center'},avatarText:{color:'#fff',fontWeight:'800'},
  search:{height:50,marginTop:18,borderRadius:14,backgroundColor:'#fff',borderWidth:1,borderColor:'#edf0f5',flexDirection:'row',alignItems:'center',paddingHorizontal:14},searchIcon:{fontSize:22,color:'#8b96a8',marginRight:8},input:{flex:1,fontSize:14},
  roles:{flexDirection:'row',gap:6,marginTop:12},role:{flex:1,alignItems:'center',paddingVertical:9,borderRadius:9,backgroundColor:'#fff'},roleActive:{backgroundColor:'#172234'},roleText:{fontSize:11,fontWeight:'700',color:'#667085'},roleTextActive:{color:'#fff'},
  hero:{height:150,marginTop:16,borderRadius:18,backgroundColor:'#f47b20',padding:22,overflow:'hidden',flexDirection:'row',justifyContent:'space-between'},heroCopy:{width:'70%'},heroKicker:{color:'#ffe4cf',fontSize:10,fontWeight:'900',letterSpacing:1},heroTitle:{color:'#fff',fontSize:24,fontWeight:'900',marginTop:7},heroText:{color:'#fff7f1',fontSize:12,marginTop:5},
  bottle:{width:78,height:108,borderRadius:38,borderWidth:7,borderColor:'#fff',backgroundColor:'#e85d16',alignItems:'center',justifyContent:'center',transform:[{rotate:'5deg'}]},bottleText:{color:'#fff',fontWeight:'900',fontSize:12},
  sectionTitle:{marginTop:22,marginBottom:10,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},sectionHeading:{fontSize:18,fontWeight:'900'},link:{fontSize:12,color:'#e56f1a',fontWeight:'800'},
  card:{height:92,backgroundColor:'#fff',borderRadius:14,borderWidth:1,borderColor:'#edf0f5',padding:12,marginBottom:10,flexDirection:'row'},storeMark:{width:58,height:58,borderRadius:12,backgroundColor:'#fff1e7',alignItems:'center',justifyContent:'center'},storeMarkText:{color:'#f47b20',fontSize:24,fontWeight:'900'},storeInfo:{flex:1,marginLeft:12,justifyContent:'center'},storeRow:{flexDirection:'row',justifyContent:'space-between'},storeName:{fontSize:15,fontWeight:'900'},open:{color:'#16855a',fontSize:10,fontWeight:'800'},distance:{fontSize:11,color:'#7c8798',marginTop:5},price:{fontSize:12,fontWeight:'800',marginTop:5},
  bottomNav:{height:64,marginTop:10,borderRadius:16,backgroundColor:'#fff',borderWidth:1,borderColor:'#edf0f5',flexDirection:'row',alignItems:'center',justifyContent:'space-around'},navItem:{color:'#98a2b3',fontSize:11},navActive:{color:'#e56f1a',fontWeight:'900'}
};
