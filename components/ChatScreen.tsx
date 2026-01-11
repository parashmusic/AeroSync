
import React, { useState, useEffect } from "react";
import { 
  View, 
  Text, 
  TouchableOpacity, 
  TextInput, 
  FlatList, 
  StyleSheet, 
  Alert,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView
} from "react-native";
import WifiDirect from "../native/WifiDirect";

type Peer = {
  name: string;
  address: string; // MAC Address
};

export default function ChatScreen() {
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<{sender: 'me' | 'peer', text: string}[]>([]);
  const [peers, setPeers] = useState<Peer[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isGroupOwner, setIsGroupOwner] = useState(false);
  const [targetAddress, setTargetAddress] = useState<string | null>(null);

  useEffect(() => {
    const msgSub = WifiDirect.onMessageReceived((msg: string) => {
      setMessages(prev => [...prev, { sender: 'peer', text: msg }]);
    });
    
    const peerSub = WifiDirect.onPeersDiscovered((deviceList: Peer[]) => {
      setPeers(deviceList);
    });

    const connSub = WifiDirect.onConnectionInfo((info: any) => {
      console.log("Connection Info:", info);
      setIsConnected(true);
      setIsGroupOwner(info.isGroupOwner);
      
      if (!info.isGroupOwner && info.groupOwnerAddress) {
        // We are client, send to GO
        setTargetAddress(info.groupOwnerAddress);
        Alert.alert("Connected", `Connected to Group Owner: ${info.groupOwnerAddress}`);
      } else {
        // We are GO, waiting for client
        Alert.alert("Connected", "You are the Group Owner. Waiting for messages...");
      }
    });
    
    return () => {
      msgSub.remove();
      peerSub.remove();
      connSub.remove();
    };
  }, []);

  const connectToPeer = (peer: Peer) => {
    console.log("Connecting to:", peer.address);
    Alert.alert("Connecting", `Attempting to connect to ${peer.name || peer.address}...`);
    WifiDirect.connect(peer.address);
  };

  const handleDiscover = () => {
    Alert.alert("Discovery Started", "Scanning for nearby Wi-Fi Direct devices...");
    WifiDirect.discoverPeers();
  };

  const sendMessage = () => {
    if (!message.trim()) return;

    if (isConnected && targetAddress) {
      WifiDirect.sendMessage(targetAddress, message);
      setMessages(prev => [...prev, { sender: 'me', text: message }]);
      setMessage("");
    } else if (isConnected && isGroupOwner) {
       Alert.alert("Notice", "As Group Owner, you can currently only receive messages (Prototype limit).");
    } else {
      Alert.alert("Error", "Not connected to any device.");
    }
  };

  const renderPeer = ({ item }: { item: Peer }) => (
    <View style={styles.peerCard}>
      <View style={styles.peerInfo}>
        <View style={styles.avatarPlaceholder}>
          <Text style={styles.avatarText}>{item.name ? item.name[0].toUpperCase() : "?"}</Text>
        </View>
        <View>
          <Text style={styles.peerName}>{item.name || "Unknown Device"}</Text>
          <Text style={styles.peerAddress}>{item.address}</Text>
        </View>
      </View>
      <TouchableOpacity style={styles.connectButton} onPress={() => connectToPeer(item)}>
        <Text style={styles.connectButtonText}>Connect</Text>
      </TouchableOpacity>
    </View>
  );

  const renderMessage = ({ item }: { item: { sender: 'me' | 'peer', text: string } }) => (
    <View style={[
      styles.messageBubble, 
      item.sender === 'me' ? styles.myMessage : styles.peerMessage
    ]}>
      <Text style={[
        styles.messageText,
        item.sender === 'me' ? styles.myMessageText : styles.peerMessageText
      ]}>{item.text}</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="dark-content" backgroundColor="#fff" />
      <View style={styles.container}>
        
        {/* Header Area */}
        <View style={styles.appHeader}>
          <Text style={styles.appTitle}>Wi-Fi Chat</Text>
          {isConnected && (
            <View style={styles.statusBadge}>
              <View style={styles.statusDot} />
              <Text style={styles.statusText}>{isGroupOwner ? "Host" : "Client"}</Text>
            </View>
          )}
        </View>

        {!isConnected ? (
          <View style={styles.discoveryContainer}>
            <View style={styles.discoveryHeader}>
              <Text style={styles.sectionTitle}>Nearby Devices</Text>
              <TouchableOpacity style={styles.discoverButton} onPress={handleDiscover}>
                <Text style={styles.discoverButtonText}>Scan</Text>
              </TouchableOpacity>
            </View>

            <FlatList 
              data={peers}
              keyExtractor={(item) => item.address}
              renderItem={renderPeer}
              contentContainerStyle={styles.peersList}
              ListEmptyComponent={
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>No devices found yet.</Text>
                  <Text style={styles.emptyStateSubtext}>Make sure Wi-Fi is on and tap Scan.</Text>
                </View>
              }
            />
          </View>
        ) : (
          <View style={styles.chatContainer}>
            <FlatList 
              style={styles.messagesList}
              data={messages} 
              renderItem={renderMessage}
              keyExtractor={(_, index) => index.toString()}
              contentContainerStyle={{ padding: 15 }}
            />
            
            <KeyboardAvoidingView 
              behavior={Platform.OS === "ios" ? "padding" : "height"}
              keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
              style={styles.inputWrapper}
            >
              <View style={styles.inputContainer}>
                <TextInput 
                  style={styles.input}
                  value={message} 
                  onChangeText={setMessage} 
                  placeholder="Type a message..." 
                  placeholderTextColor="#999"
                  multiline
                />
                <TouchableOpacity 
                  style={[styles.sendButton, !message.trim() && styles.sendButtonDisabled]} 
                  onPress={sendMessage}
                  disabled={!message.trim()}
                >
                  <Text style={styles.sendButtonText}>Send</Text>
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1, 
    backgroundColor: '#fff',
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight : 0 
  },
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  
  appHeader: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appTitle: { fontSize: 22, fontWeight: '800', color: '#1a1a1a' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e6f7ed',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#00c853', marginRight: 6 },
  statusText: { fontSize: 12, fontWeight: '600', color: '#00c853' },

  /* Discovery Section */
  discoveryContainer: { flex: 1, padding: 20 },
  discoveryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#333' },
  discoverButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    shadowColor: '#007AFF',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  discoverButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  
  peersList: { paddingBottom: 20 },
  peerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
    justifyContent: 'space-between'
  },
  peerInfo: { flexDirection: 'row', alignItems: 'center' },
  avatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#f0f2f5',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: { fontSize: 18, fontWeight: 'bold', color: '#007AFF' },
  peerName: { fontSize: 16, fontWeight: '600', color: '#1a1a1a' },
  peerAddress: { fontSize: 12, color: '#888', marginTop: 2 },
  connectButton: {
    backgroundColor: '#f0f2f5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  connectButtonText: { color: '#007AFF', fontWeight: '600', fontSize: 13 },
  emptyState: { alignItems: 'center', marginTop: 50 },
  emptyStateText: { fontSize: 16, color: '#555', fontWeight: '500' },
  emptyStateSubtext: { fontSize: 14, color: '#999', marginTop: 5 },

  /* Chat Section */
  chatContainer: { flex: 1 },
  messagesList: { flex: 1 },
  messageBubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 20,
    marginBottom: 8,
  },
  myMessage: {
    alignSelf: 'flex-end',
    backgroundColor: '#007AFF',
    borderBottomRightRadius: 4,
  },
  peerMessage: {
    alignSelf: 'flex-start',
    backgroundColor: '#fff',
    borderBottomLeftRadius: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  messageText: { fontSize: 16, lineHeight: 22 },
  myMessageText: { color: '#fff' },
  peerMessageText: { color: '#1a1a1a' },

  /* Input Area */
  inputWrapper: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#f0f0f0',
    padding: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8f9fa',
    borderRadius: 25,
    paddingHorizontal: 15,
    paddingVertical: 5,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
  },
  sendButton: {
    marginLeft: 10,
    backgroundColor: '#007AFF',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonDisabled: { backgroundColor: '#ccc' },
  sendButtonText: { color: '#fff', fontWeight: 'bold', fontSize: 10 },
});