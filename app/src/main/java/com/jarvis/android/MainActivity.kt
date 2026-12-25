package com.jarvis.android

import android.Manifest
import android.content.Intent
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.util.Locale

data class ChatMessage(
    val message: String,
    val isUser: Boolean
)

private val Cyan = Color(0xFF38DDF5)
private val Background = Color(0xFF070B13)
private val Panel = Color(0xFF111B2A)
private val Muted = Color(0xFF91A4B8)
private val White = Color(0xFFF1F6FC)

class MainActivity : ComponentActivity() {

    private var speechRecognizer: SpeechRecognizer? = null
    private var voiceEngine: VoiceEngine? = null
    private lateinit var aiController: AiController

    private val availableVoices = mutableStateListOf<String>()

    private var voiceReady by mutableStateOf(false)
    private var selectedVoice by mutableStateOf("")

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        aiController = AiController(this)

        voiceEngine = VoiceEngine(this) {
            runOnUiThread {
                voiceReady = true
                availableVoices.clear()
                availableVoices.addAll(
                    voiceEngine?.getAvailableVoices()
                        ?.map { it.name } ?: emptyList()
                )

                if (availableVoices.isNotEmpty()) {
                    selectedVoice = availableVoices.first()
                }
            }
        }

        setContent {
            JarvisApp(
                aiController = aiController,
                voices = availableVoices,
                voiceReady = voiceReady,
                selectedVoice = selectedVoice,
                onListen = { callback ->
                    startListening(callback)
                },
                onSelectVoice = { name ->
                    val success = voiceEngine?.selectVoice(name) ?: false
                    if (success) selectedVoice = name
                    success
                },
                onPreviewVoice = { name ->
                    voiceEngine?.previewVoice(name)
                },
                onSpeak = { message ->
                    voiceEngine?.speak(message)
                }
            )
        }
    }

    private fun startListening(callback: (String) -> Unit) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) {
            callback("Speech recognition is unavailable.")
            return
        }

        speechRecognizer?.destroy()
        speechRecognizer = SpeechRecognizer.createSpeechRecognizer(this)

        speechRecognizer?.setRecognitionListener(
            object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
                override fun onPartialResults(results: Bundle?) {}

                override fun onError(error: Int) {
                    callback("I couldn't recognize that. Please try again.")
                }

                override fun onResults(results: Bundle?) {
                    val words = results?.getStringArrayList(
                        SpeechRecognizer.RESULTS_RECOGNITION
                    )
                    callback(words?.firstOrNull() ?: "No speech detected.")
                }
            }
        )

        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(
                RecognizerIntent.EXTRA_LANGUAGE_MODEL,
                RecognizerIntent.LANGUAGE_MODEL_FREE_FORM
            )
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.US)
        }

        speechRecognizer?.startListening(intent)
    }

    override fun onDestroy() {
        speechRecognizer?.destroy()
        voiceEngine?.release()
        if (::aiController.isInitialized) aiController.close()
        super.onDestroy()
    }
}

@Composable
fun JarvisApp(
    aiController: AiController,
    voices: List<String>,
    voiceReady: Boolean,
    selectedVoice: String,
    onListen: ((String) -> Unit) -> Unit,
    onSelectVoice: (String) -> Boolean,
    onPreviewVoice: (String) -> Unit,
    onSpeak: (String) -> Unit
) {
    var page by remember { mutableStateOf("HOME") }
    var listening by remember { mutableStateOf(false) }
    var pendingVoiceText by remember { mutableStateOf("") }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            listening = true
            onListen { result ->
                listening = false
                if (result.isNotBlank() && !result.startsWith("I couldn't") && result != "No speech detected.") {
                    pendingVoiceText = result
                    page = "CHAT"
                }
            }
        } else {
            listening = false
        }
    }

    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Cyan,
            background = Background,
            surface = Panel,
            onBackground = White,
            onSurface = White
        )
    ) {
        Scaffold(
            containerColor = Background,
            bottomBar = {
                NavigationBar(
                    containerColor = Color(0xFF0C1420),
                    tonalElevation = 0.dp
                ) {
                    val pages = listOf(
                        "HOME", "CHAT", "FILES", "VOICE", "ABOUT"
                    )
                    val symbols = listOf("⌂", "◉", "▤", "♫", "ⓘ")

                    pages.forEachIndexed { index, name ->
                        NavigationBarItem(
                            selected = page == name,
                            onClick = { page = name },
                            icon = {
                                Text(symbols[index], fontSize = 20.sp)
                            },
                            label = {
                                Text(name, fontSize = 9.sp)
                            },
                            colors = NavigationBarItemDefaults.colors(
                                selectedIconColor = Cyan,
                                selectedTextColor = Cyan,
                                indicatorColor = Color(0xFF173448),
                                unselectedIconColor = Muted,
                                unselectedTextColor = Muted
                            )
                        )
                    }
                }
            }
        ) { padding ->
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(padding)
                    .background(
                        Brush.verticalGradient(
                            listOf(
                                Color(0xFF101C2B),
                                Background,
                                Color(0xFF080F19)
                            )
                        )
                    )
            ) {
                when (page) {
                    "HOME" -> HomeScreen(
                        listening = listening,
                        onActivate = {
                            if (!listening) {
                                permissionLauncher.launch(
                                    Manifest.permission.RECORD_AUDIO
                                )
                            }
                        },
                        onChat = { page = "CHAT" },
                        onVoice = { page = "VOICE" },
                        onFiles = { page = "FILES" }
                    )

                    "CHAT" -> AiChatScreen(
                        controller = aiController,
                        pendingVoiceText = pendingVoiceText,
                        onVoiceTextConsumed = { pendingVoiceText = "" },
                        onSpeak = onSpeak
                    )

                    "FILES" -> FilesScreen()

                    "VOICE" -> VoiceSettingsScreen(
                        voices = voices,
                        voiceReady = voiceReady,
                        selectedVoice = selectedVoice,
                        onSelect = { onSelectVoice(it) },
                        onPreview = { onPreviewVoice(it) }
                    )

                    "ABOUT" -> AboutScreen()
                }
            }
        }
    }
}

@Composable
fun HomeScreen(listening: Boolean, onActivate: () -> Unit, onChat: () -> Unit, onVoice: () -> Unit, onFiles: () -> Unit) {
    Column(Modifier.fillMaxSize().background(Color(0xFF030609)).padding(horizontal = 26.dp, vertical = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text("JARVIS", color = White, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 3.sp)
                Text("PERSONAL INTELLIGENCE", color = Muted, fontSize = 8.sp, letterSpacing = 1.8.sp)
            }
            Row(Modifier.clip(CircleShape).background(Color(0xFF101820)).border(1.dp, Color(0xFF263D52), CircleShape).clickable { onVoice() }.padding(horizontal = 12.dp, vertical = 9.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(6.dp).background(if (listening) Color(0xFF55D9FF) else Color(0xFF6D8999), CircleShape))
                Spacer(Modifier.width(7.dp))
                Text(if (listening) "ACTIVE" else "STANDBY", color = Color(0xFFB7D5E4), fontSize = 8.sp, letterSpacing = 1.sp)
            }
        }
        Spacer(Modifier.weight(1f))
        AssistantCore(listening = listening)
        Spacer(Modifier.height(22.dp))
        Text(if (listening) "I'm listening." else "How can I help?", color = White, fontSize = 24.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center)
        Spacer(Modifier.height(9.dp))
        Text(if (listening) "Speak naturally. I'll take it from here." else "Ask anything. I'll take care of the details.", color = Muted, fontSize = 12.sp, textAlign = TextAlign.Center)
        Spacer(Modifier.height(25.dp))
        Box(Modifier.size(76.dp).clip(CircleShape).background(Brush.radialGradient(listOf(Color(0xFF5ABEFF), Color(0xFF1767C9), Color(0xFF0A2144)))).border(1.dp, Color(0xFF8CCFFF).copy(alpha = .8f), CircleShape).clickable { onActivate() }, contentAlignment = Alignment.Center) {
            Text(if (listening) "Ⅱ" else "●", color = Color.White, fontSize = if (listening) 26.sp else 20.sp)
        }
        Spacer(Modifier.height(11.dp))
        Text(if (listening) "TAP TO STOP" else "TAP TO SPEAK", color = Color(0xFF9FC9E8), fontSize = 9.sp, letterSpacing = 2.sp)
        Spacer(Modifier.weight(1f))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically) {
            VoiceShortcut("CHAT", "◌", onChat)
            VoiceShortcut("VOICE", "⌁", onVoice)
            VoiceShortcut("FILES", "▤", onFiles)
        }
        Spacer(Modifier.height(13.dp))
        Text("JARVIS  •  DEVICE COMPANION", color = Color(0xFF526878), fontSize = 8.sp, letterSpacing = 1.5.sp)
    }
}
@Composable
private fun VoiceShortcut(label: String, glyph: String, onClick: () -> Unit) {
    Column(Modifier.clip(RoundedCornerShape(14.dp)).clickable { onClick() }.padding(horizontal = 18.dp, vertical = 10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Text(glyph, color = Color(0xFF8BCBFA), fontSize = 21.sp)
        Spacer(Modifier.height(4.dp))
        Text(label, color = Color(0xFF91A9B9), fontSize = 8.sp, letterSpacing = 1.2.sp)
    }
}
@Composable
fun AssistantCore(listening: Boolean) {
    val transition = rememberInfiniteTransition(label = "jarvis-orb")
    val rotation by transition.animateFloat(0f, 360f, infiniteRepeatable(tween(12000, easing = LinearEasing), RepeatMode.Restart), label = "orb-rotation")
    val pulse by transition.animateFloat(0.94f, if (listening) 1.12f else 1.04f, infiniteRepeatable(tween(if (listening) 850 else 2200), RepeatMode.Reverse), label = "orb-pulse")
    Box(Modifier.fillMaxWidth().height(250.dp), contentAlignment = Alignment.Center) {
        Box(Modifier.size(236.dp).background(Brush.radialGradient(listOf(Color(0x332C8FFF), Color(0x111A70C8), Color.Transparent)), CircleShape))
        Box(Modifier.size(190.dp).graphicsLayer { rotationZ = rotation }.border(1.dp, Color(0x664D9EFF), CircleShape))
        Box(Modifier.size(156.dp).graphicsLayer { rotationZ = -rotation * .72f }.border(1.dp, Color(0x8875BFFF), CircleShape))
        Box(Modifier.size(116.dp).graphicsLayer { scaleX = pulse; scaleY = pulse }.background(Brush.radialGradient(listOf(Color(0xFF8BD4FF), Color(0xFF287DDE), Color(0xFF071A3D))), CircleShape).border(1.dp, Color(0xFFB7E4FF), CircleShape))
        Box(Modifier.size(74.dp).graphicsLayer { rotationZ = rotation * .55f }.border(1.dp, Color(0xCCB4E6FF), CircleShape))
        Box(Modifier.offset(x = 78.dp, y = (-61).dp).size(5.dp).background(Color(0xFF9BD7FF), CircleShape))
        Box(Modifier.offset(x = (-83).dp, y = 47.dp).size(4.dp).background(Color(0xFF4D9EFF), CircleShape))
    }
}
@Composable
fun QuickAction(
    modifier: Modifier = Modifier,
    symbol: String,
    title: String,
    subtitle: String,
    onClick: () -> Unit
) {
    Row(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(Panel)
            .border(
                1.dp,
                Color(0xFF22384B),
                RoundedCornerShape(16.dp)
            )
            .clickable { onClick() }
            .padding(14.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        Box(
            modifier = Modifier
                .size(42.dp)
                .background(Color(0xFF173448), RoundedCornerShape(13.dp)),
            contentAlignment = Alignment.Center
        ) {
            Text(symbol, color = Cyan, fontSize = 22.sp)
        }

        Spacer(Modifier.width(11.dp))

        Column {
            Text(
                title,
                color = White,
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold
            )
            Spacer(Modifier.height(3.dp))
            Text(
                subtitle,
                color = Muted,
                fontSize = 9.sp
            )
        }
    }
}

@Composable
fun VoiceSettingsScreen(
    voices: List<String>,
    voiceReady: Boolean,
    selectedVoice: String,
    onSelect: (String) -> Unit,
    onPreview: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(22.dp)
    ) {
        Text(
            "VOICE SETTINGS",
            color = Cyan,
            fontSize = 24.sp,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "Choose and preview a voice installed on your device.",
            color = Muted,
            fontSize = 13.sp
        )
        Spacer(Modifier.height(20.dp))

        when {
            !voiceReady -> {
                CircularProgressIndicator(color = Cyan)
                Spacer(Modifier.height(12.dp))
                Text("Initializing voice engine...", color = Muted)
            }

            voices.isEmpty() -> {
                Text(
                    "No voices were found. Install a voice in your Android Text-to-Speech settings and reopen MINIMAL.",
                    color = White
                )
            }

            else -> {
                Text(
                    "AVAILABLE VOICES",
                    color = Cyan,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold
                )
                Spacer(Modifier.height(12.dp))
                voices.forEach { voice ->
                    VoiceItem(
                        voiceName = voice,
                        selected = voice == selectedVoice,
                        onSelect = { onSelect(voice) },
                        onPreview = { onPreview(voice) }
                    )
                    Spacer(Modifier.height(10.dp))
                }
            }
        }
    }
}

@Composable
fun VoiceItem(
    voiceName: String,
    selected: Boolean,
    onSelect: () -> Unit,
    onPreview: () -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(Panel, RoundedCornerShape(15.dp))
            .border(
                1.dp,
                if (selected) Cyan else Color(0xFF22384B),
                RoundedCornerShape(15.dp)
            )
            .padding(14.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            RadioButton(
                selected = selected,
                onClick = onSelect,
                colors = RadioButtonDefaults.colors(
                    selectedColor = Cyan
                )
            )
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    voiceName,
                    color = White,
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    if (selected) "Currently selected" else "Installed voice",
                    color = Muted,
                    fontSize = 10.sp
                )
            }
        }

        OutlinedButton(
            onClick = onPreview,
            modifier = Modifier.fillMaxWidth()
        ) {
            Text("▶  PREVIEW VOICE", color = Cyan)
        }
    }
}

@Composable
fun FilesScreen() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Text(
            "DOCUMENT WORKSPACE",
            color = Cyan,
            fontSize = 21.sp,
            fontWeight = FontWeight.Bold,
            textAlign = TextAlign.Center
        )
        Spacer(Modifier.height(20.dp))
        Text("▤", color = Cyan, fontSize = 64.sp)
        Text(
            "Your files, in one place.",
            color = White,
            fontSize = 17.sp
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "Document upload and analysis are planned for a future update.",
            color = Muted,
            textAlign = TextAlign.Center
        )
    }
}

@Composable
fun AboutScreen() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(22.dp)
    ) {
        Text(
            "ABOUT MINIMAL",
            color = Cyan,
            fontSize = 27.sp,
            fontWeight = FontWeight.Bold
        )
        Spacer(Modifier.height(8.dp))
        Text(
            "THINK  •  ASK  •  ACHIEVE",
            color = Muted,
            fontSize = 11.sp,
            letterSpacing = 2.sp
        )
        Spacer(Modifier.height(24.dp))

        CreditCard("PROJECT CREATOR", "Dhruv Bhattacharjee")
        CreditCard(
            "ABOUT THE PROJECT",
            "MINIMAL is an independent personal AI assistant project focused on a simple interface, useful voice interaction and local AI."
        )
        CreditCard(
            "AI DEVELOPMENT ASSISTANCE",
            "ChatGPT by OpenAI assisted with architecture planning, programming guidance and debugging."
        )
        CreditCard(
            "PROJECT PRINCIPLE",
            "Useful technology, thoughtful design and a focus on user control."
        )

        Spacer(Modifier.height(20.dp))
        Text(
            "INDEPENDENT PROJECT  •  VERSION 0.2",
            color = Muted,
            fontSize = 10.sp,
            textAlign = TextAlign.Center,
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
fun CreditCard(
    title: String,
    value: String
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 6.dp)
            .background(Panel, RoundedCornerShape(15.dp))
            .border(
                1.dp,
                Color(0xFF22384B),
                RoundedCornerShape(15.dp)
            )
            .padding(15.dp)
    ) {
        Text(
            title,
            color = Cyan,
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.sp
        )
        Spacer(Modifier.height(6.dp))
        Text(
            value,
            color = White,
            fontSize = 13.sp,
            lineHeight = 19.sp
        )
    }
}
