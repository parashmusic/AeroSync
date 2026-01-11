package com.parashmusic.wifichatprototype

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.NetworkInfo
import android.net.wifi.p2p.WifiP2pConfig
import android.net.wifi.p2p.WifiP2pDevice
import android.net.wifi.p2p.WifiP2pDeviceList
import android.net.wifi.p2p.WifiP2pInfo
import android.net.wifi.p2p.WifiP2pManager
import android.net.wifi.p2p.WifiP2pManager.ConnectionInfoListener
import android.net.wifi.WpsInfo
import android.os.Build
import com.facebook.react.bridge.*
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.*
import java.net.ServerSocket
import java.net.Socket

class WifiDirectModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext), WifiP2pManager.PeerListListener, ConnectionInfoListener {

  private var manager: WifiP2pManager? = null
  private var channel: WifiP2pManager.Channel? = null
  private var isReceiverRegistered = false

  init {
      try {
          manager = reactContext.getSystemService(Context.WIFI_P2P_SERVICE) as? WifiP2pManager
          if (manager != null) {
              channel = manager?.initialize(reactContext, reactContext.mainLooper, null)
          }
      } catch (e: Exception) {
          e.printStackTrace()
      }
  }

  private val receiver = object : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
      when (intent.action) {
        WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION -> {
          manager?.requestPeers(channel, this@WifiDirectModule)
        }
        WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION -> {
          val networkInfo = if (Build.VERSION.SDK_INT >= 33) {
              intent.getParcelableExtra(WifiP2pManager.EXTRA_NETWORK_INFO, NetworkInfo::class.java)
          } else {
              @Suppress("DEPRECATION")
              intent.getParcelableExtra<NetworkInfo>(WifiP2pManager.EXTRA_NETWORK_INFO)
          }
          
          if (networkInfo?.isConnected == true) {
            manager?.requestConnectionInfo(channel, this@WifiDirectModule)
          }
        }
      }
    }
  }

  override fun getName(): String {
    return "WifiDirectModule"
  }

  @ReactMethod
  fun addListener(eventName: String) {
    // Keep: Required for RN built-in Event Emitter Calls.
  }

  @ReactMethod
  fun removeListeners(count: Int) {
    // Keep: Required for RN built-in Event Emitter Calls.
  }

  @ReactMethod
  fun discoverPeers() {
    if (manager == null || channel == null) return

    if (!isReceiverRegistered) {
      val intentFilter = IntentFilter().apply {
        addAction(WifiP2pManager.WIFI_P2P_PEERS_CHANGED_ACTION)
        addAction(WifiP2pManager.WIFI_P2P_CONNECTION_CHANGED_ACTION)
      }
      reactContext.registerReceiver(receiver, intentFilter)
      isReceiverRegistered = true
    }

    try {
        manager?.discoverPeers(channel, object : WifiP2pManager.ActionListener {
          override fun onSuccess() {}
          override fun onFailure(reasonCode: Int) {}
        })
    } catch (e: SecurityException) {
        e.printStackTrace()
    }
  }

  @ReactMethod
  fun connect(targetDeviceAddress: String) {
    if (manager == null || channel == null) return

    val config = WifiP2pConfig().apply {
      deviceAddress = targetDeviceAddress
      wps.setup = WpsInfo.PBC
    }

    try {
        manager?.connect(channel, config, object : WifiP2pManager.ActionListener {
          override fun onSuccess() {
            // Connection initiation successful
          }

          override fun onFailure(reason: Int) {
            // Connection initiation failed
          }
        })
    } catch (e: SecurityException) {
        e.printStackTrace()
    }
  }

  override fun onPeersAvailable(peers: WifiP2pDeviceList?) {
    val deviceList = Arguments.createArray()
    peers?.deviceList?.forEach { device ->
      val map = Arguments.createMap()
      map.putString("name", device.deviceName)
      map.putString("address", device.deviceAddress)
      deviceList.pushMap(map)
    }

    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("PeersDiscovered", deviceList)
  }

  override fun onConnectionInfoAvailable(info: WifiP2pInfo) {
    val params = Arguments.createMap()
    params.putBoolean("isGroupOwner", info.isGroupOwner)
    params.putString("groupOwnerAddress", info.groupOwnerAddress?.hostAddress)

    reactContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit("ConnectionInfo", params)
      
    if (info.groupFormed && info.isGroupOwner) {
        // If we are the host, start the server
        startServer()
    }
  }

  override fun onCatalystInstanceDestroy() {
    super.onCatalystInstanceDestroy()
    if (isReceiverRegistered) {
      try {
        reactContext.unregisterReceiver(receiver)
      } catch (e: Exception) {
        // Already unregistered or not registered
      }
      isReceiverRegistered = false
    }
  }

  private var serverSocket: ServerSocket? = null
  private var isServerRunning = false

  @ReactMethod
  fun startServer() {
    if (isServerRunning) return
    isServerRunning = true
    
    Thread {
      try {
          serverSocket = ServerSocket(8888)
          
          while (isServerRunning) {
            try {
                val client = serverSocket?.accept()
                
                // Handle client in a separate thread
                Thread {
                    try {
                        val reader = BufferedReader(InputStreamReader(client?.getInputStream()))
                        var msg: String?
                        while (reader.readLine().also { msg = it } != null) {
                            reactContext
                              .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                              .emit("MessageReceived", msg)
                        }
                        client?.close()
                    } catch (e: Exception) {
                        e.printStackTrace()
                    }
                }.start()
                
            } catch (e: IOException) {
                // Socket might be closed
                e.printStackTrace()
            }
          }
      } catch (e: IOException) {
          e.printStackTrace()
          isServerRunning = false
      }
    }.start()
  }

  @ReactMethod
  fun stopServer() {
      isServerRunning = false
      try {
          serverSocket?.close()
          serverSocket = null
      } catch (e: IOException) {
          e.printStackTrace()
      }
  }

  @ReactMethod
  fun sendMessage(address: String, message: String) {
    Thread {
      try {
        val socket = Socket(address, 8888)
        val writer = PrintWriter(socket.getOutputStream(), true)
        writer.println(message)
        socket.close()
      } catch (e: IOException) {
        e.printStackTrace()
      }
    }.start()
  }
}