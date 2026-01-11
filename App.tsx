
import { registerRootComponent } from 'expo';
import React, { useEffect } from "react";
import { SafeAreaView, PermissionsAndroid, Platform, Alert } from "react-native";
import ChatScreen from "./components/ChatScreen";

export default function App() {
  
  useEffect(() => {
    const requestPermissions = async () => {
      try {
        if (Platform.OS === 'android') {
          const granted = await PermissionsAndroid.requestMultiple([
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
            // NEARBY_WIFI_DEVICES is only available in API 33+, so we check platform version or just request it safely (it might be undefined in older RN versions type definitions)
            // For safety in this prototype, we request location which is the main blocker for P2P legacy.
            // If using RN 0.70+, PermissionsAndroid.PERMISSIONS.NEARBY_WIFI_DEVICES exists. 
            // We'll try to request it if available, or fall back.
            'android.permission.NEARBY_WIFI_DEVICES' as any
          ]);

          console.log("Permissions:", granted);
          
          if (granted['android.permission.ACCESS_FINE_LOCATION'] !== PermissionsAndroid.RESULTS.GRANTED && 
              granted['android.permission.NEARBY_WIFI_DEVICES' as any] !== PermissionsAndroid.RESULTS.GRANTED) {
             Alert.alert("Permission Denied", "Wi-Fi Direct requires Location or Nearby Devices permission.");
          }
        }
      } catch (err) {
        console.warn(err);
      }
    };

    requestPermissions();
  }, []);

  return (
    <>
      <ChatScreen />
    </>
  );
}

registerRootComponent(App);
