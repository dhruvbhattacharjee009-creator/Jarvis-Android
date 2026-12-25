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
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.input.ImeAction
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
        window.statusBarColor = android.graphics.Color.BLACK
        window.navigationBarColor = android.graphics.Color.BLACK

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
                onStopListening = {
                    speechRecognizer?.cancel()
                    speechRecognizer?.destroy()
                    speechRecognizer = null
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
    onStopListening: () -> Unit,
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
                if (page != "HOME") {
                    NavigationBar(
                        containerColor = Color(0xFF080D15),
                        tonalElevation = 0.dp
                    ) {
                        val pages = listOf("HOME", "CHAT", "FILES", "VOICE", "ABOUT")
                        val symbols = listOf("⌂", "◉", "▤", "♫", "ⓘ")
                        pages.forEachIndexed { index, name ->
                            NavigationBarItem(
                                selected = page == name,
                                onClick = { page = name },
                                icon = { Text(symbols[index], fontSize = 20.sp) },
                                label = { Text(name, fontSize = 9.sp) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = Color(0xFF8DCBFF),
                                    selectedTextColor = Color(0xFF8DCBFF),
                                    indicatorColor = Color(0xFF122A43),
                                    unselectedIconColor = Color(0xFF647687),
                                    unselectedTextColor = Color(0xFF647687)
                                )
                            )
                        }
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
                            if (listening) {
                                onStopListening()
                                listening = false
                            } else {
                                permissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                        },
                        onSubmitPrompt = { prompt ->
                            pendingVoiceText = prompt
                            page = "CHAT"
                        }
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
fun HomeScreen(
    listening: Boolean,
    onActivate: () -> Unit,
    onSubmitPrompt: (String) -> Unit
) {
    var prompt by remember { mutableStateOf("") }
    val submit = {
        val message = prompt.trim()
        if (message.isNotEmpty()) {
            onSubmitPrompt(message)
            prompt = ""
        }
    }

    Box(Modifier.fillMaxSize().background(Color(0xFF020307))) {
        JarvisBackdrop()
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 25.dp)
                .padding(top = 18.dp, bottom = 20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Spacer(Modifier.weight(0.85f))
            JarvisEnergyOrb(
                listening = listening,
                modifier = Modifier.size(174.dp)
            )
            Spacer(Modifier.height(24.dp))
            Text(
                "Hello, Operator",
                color = Color(0xFF778392),
                fontSize = 12.sp,
                fontWeight = FontWeight.Medium,
                letterSpacing = 0.2.sp
            )
            Spacer(Modifier.height(10.dp))
            Text(
                "How can I help\nyou today?",
                color = Color(0xFFF5F8FC),
                fontSize = 28.sp,
                lineHeight = 33.sp,
                fontWeight = FontWeight.Medium,
                textAlign = TextAlign.Center,
                letterSpacing = (-0.7).sp
            )
            Spacer(Modifier.weight(1.15f))
            JarvisPromptBar(
                value = prompt,
                onValueChange = { prompt = it },
                listening = listening,
                onAction = {
                    if (prompt.isNotBlank()) submit() else onActivate()
                },
                onSubmit = submit
            )
        }
    }
}

@Composable
private fun JarvisBackdrop() {
    androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
        drawRect(
            brush = Brush.verticalGradient(
                colorStops = arrayOf(
                    0f to Color(0xFF020307),
                    0.68f to Color(0xFF020307),
                    0.84f to Color(0xFF06152B),
                    1f to Color(0xFF123F78)
                ),
                startY = 0f,
                endY = size.height
            )
        )
        drawRect(
            brush = Brush.radialGradient(
                colors = listOf(
                    Color(0x995DB5FF),
                    Color(0x55347FD6),
                    Color(0x000B1C38)
                ),
                center = Offset(size.width * 0.5f, size.height * 1.02f),
                radius = size.width * 0.78f
            )
        )
        drawRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color.Transparent, Color(0x55040B17), Color.Transparent),
                startY = size.height * 0.66f,
                endY = size.height
            )
        )
    }
}

@Composable
private fun JarvisEnergyOrb(
    listening: Boolean,
    modifier: Modifier = Modifier
) {
    val transition = rememberInfiniteTransition(label = "jarvis-energy")
    val rotation by transition.animateFloat(
        initialValue = -10f,
        targetValue = 350f,
        animationSpec = infiniteRepeatable(
            animation = tween(durationMillis = 18000, easing = LinearEasing),
            repeatMode = RepeatMode.Restart
        ),
        label = "orb-rotation"
    )
    val breathing by transition.animateFloat(
        initialValue = 0.94f,
        targetValue = if (listening) 1.09f else 1.025f,
        animationSpec = infiniteRepeatable(
            animation = tween(if (listening) 850 else 2600, easing = LinearEasing),
            repeatMode = RepeatMode.Reverse
        ),
        label = "orb-breathing"
    )

    androidx.compose.foundation.Canvas(modifier = modifier) {
        val c = center
        val r = size.minDimension * 0.31f
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0x773B9BFF), Color(0x332B76E5), Color.Transparent),
                center = c,
                radius = size.minDimension * 0.49f
            ),
            radius = size.minDimension * 0.49f
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0x222B8FFF), Color.Transparent),
                center = c,
                radius = size.minDimension * 0.34f
            ),
            radius = size.minDimension * 0.34f
        )

        val ribbon = Path().apply {
            moveTo(c.x - r * 0.92f, c.y + r * 0.22f)
            cubicTo(c.x - r * 1.15f, c.y - r * 0.50f, c.x - r * 0.25f, c.y - r * 1.08f, c.x + r * 0.40f, c.y - r * 0.70f)
            cubicTo(c.x + r * 1.02f, c.y - r * 0.33f, c.x + r * 1.04f, c.y + r * 0.55f, c.x + r * 0.34f, c.y + r * 0.82f)
            cubicTo(c.x - r * 0.30f, c.y + r * 1.05f, c.x - r * 0.99f, c.y + r * 0.52f, c.x - r * 0.64f, c.y - r * 0.02f)
            cubicTo(c.x - r * 0.40f, c.y - r * 0.40f, c.x + r * 0.20f, c.y - r * 0.45f, c.x + r * 0.55f, c.y - r * 0.12f)
        }
        val innerRibbon = Path().apply {
            moveTo(c.x - r * 0.54f, c.y + r * 0.12f)
            cubicTo(c.x - r * 0.24f, c.y - r * 0.30f, c.x + r * 0.30f, c.y - r * 0.31f, c.x + r * 0.56f, c.y + r * 0.08f)
            cubicTo(c.x + r * 0.22f, c.y - r * 0.08f, c.x - r * 0.05f, c.y + r * 0.16f, c.x - r * 0.12f, c.y + r * 0.43f)
        }

        rotate(rotation, pivot = c) {
            val scale = breathing
            val width = 5.2f * scale
            drawPath(
                ribbon,
                color = Color(0x553B9DFF),
                style = Stroke(width = width * 3.2f, cap = StrokeCap.Round)
            )
            drawPath(
                ribbon,
                brush = Brush.sweepGradient(
                    colors = listOf(
                        Color(0xFF123DAB),
                        Color(0xFF45B9FF),
                        Color(0xFFE0F5FF),
                        Color(0xFF399CFF),
                        Color(0xFF123DAB)
                    ),
                    center = c
                ),
                style = Stroke(width = width, cap = StrokeCap.Round)
            )
            drawPath(
                ribbon,
                color = Color(0xCCB9E9FF),
                style = Stroke(width = 1.15f * scale, cap = StrokeCap.Round)
            )
            drawPath(
                innerRibbon,
                color = Color(0x883C9EFF),
                style = Stroke(width = 3.6f * scale, cap = StrokeCap.Round)
            )
            drawPath(
                innerRibbon,
                color = Color(0xCCE4F8FF),
                style = Stroke(width = 1.0f * scale, cap = StrokeCap.Round)
            )
        }
        drawCircle(Color(0xFFB7E7FF), radius = 1.5.dp.toPx(), center = Offset(c.x + r * 0.98f, c.y - r * 0.55f))
    }
}

@Composable
private fun JarvisPromptBar(
    value: String,
    onValueChange: (String) -> Unit,
    listening: Boolean,
    onAction: () -> Unit,
    onSubmit: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(58.dp)
            .background(
                brush = Brush.verticalGradient(
                    colors = listOf(Color(0xAA345A86), Color(0xBB12243A), Color(0xCC0C1B31))
                ),
                shape = CircleShape
            )
            .border(
                width = 1.dp,
                brush = Brush.verticalGradient(
                    colors = listOf(Color(0x777BCBFF), Color(0x443D7FC5), Color(0x885A9BD7))
                ),
                shape = CircleShape
            )
            .padding(start = 22.dp, end = 8.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        BasicTextField(
            value = value,
            onValueChange = onValueChange,
            modifier = Modifier.weight(1f),
            singleLine = true,
            textStyle = TextStyle(
                color = Color(0xFFF1F6FC),
                fontSize = 13.sp
            ),
            cursorBrush = SolidColor(Color(0xFFB8E2FF)),
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { onSubmit() }),
            decorationBox = { innerTextField ->
                Box(contentAlignment = Alignment.CenterStart) {
                    if (value.isBlank()) {
                        Text("Ask anything...", color = Color(0xFFB0C0D1), fontSize = 13.sp)
                    }
                    innerTextField()
                }
            }
        )
        Spacer(Modifier.width(12.dp))
        Box(
            modifier = Modifier
                .size(42.dp)
                .background(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF76C8FF), Color(0xFF2E8FF3), Color(0xFF1463C6))
                    ),
                    shape = CircleShape
                )
                .border(1.dp, Color(0x99C5EAFF), CircleShape)
                .clickable { onAction() },
            contentAlignment = Alignment.Center
        ) {
            if (listening) {
                Text("Ⅱ", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
            } else {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(2.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    val heights = listOf(7.dp, 13.dp, 18.dp, 11.dp, 15.dp, 7.dp)
                    heights.forEach { barHeight ->
                        Box(
                            Modifier
                                .width(2.dp)
                                .height(barHeight)
                                .background(Color.White.copy(alpha = 0.94f), CircleShape)
                        )
                    }
                }
            }
        }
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
            "ABOUT JARVIS",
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
            "JARVIS is an independent personal AI assistant project focused on a simple interface, useful voice interaction and local AI."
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
