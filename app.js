// Animation Engine for Mythological Story Animator
class StoryAnimator {
    constructor() {
        this.canvas = document.getElementById('animationCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.images = [];
        this.backgroundMusic = null;
        this.soundEffects = [];
        this.animationFrames = [];
        this.currentFrame = 0;
        this.isPlaying = false;
        this.isPaused = false;
        this.animationSpeed = 1.0;
        this.panDuration = 3; // seconds
        this.startTime = 0;
        this.pausedTime = 0;
        this.animationId = null;
        
        // Text-to-Speech properties
        this.synthesis = window.speechSynthesis;
        this.voices = [];
        this.selectedVoice = null;
        this.mythologicalVoices = { male: null, female: null }; // Hardcoded mythological voices
        this.voiceRate = 0.9; // Slightly slower for mythological feel
        this.voicePitch = 0.8; // Lower pitch for deeper voice
        this.voiceVolume = 0.8;
        this.musicVolume = 0.5; // Background music volume (separate from voice)
        this.enableNarration = true;
        this.currentUtterance = null;
        this.narrationQueue = [];
        this.currentNarratedFrameIndex = -1;
        this.lastSoundEffectFrameIndex = -1; // Prevent playing same SFX every frame
        this.narrationPromise = null; // Serialize narration so we don't start next sentence before previous finishes

        // Video export properties
        this.isExporting = false;
        this.mediaRecorder = null;
        this.recordedChunks = [];
        this.audioContext = null;
        this.audioDestination = null;
        this.recordedAudioChunks = [];
        this.audioRecorder = null;
        
        // AI Generation properties
        this.generatedImages = [];
        this.generatedMusic = null;
        this.generatedSoundEffects = [];
        this.generatedVoices = []; // AI-generated voice audio for each scene
        this.useAIVoice = false; // Toggle between browser TTS and AI voice
        this.isGenerating = false;
        
        this.setupEventListeners();
        this.loadVoices();
        this.setupAITabs();
        this.resizeCanvas();
        window.addEventListener('resize', () => this.resizeCanvas());
    }

    setupAITabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tab = btn.dataset.tab;
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById(`${tab}Tab`).classList.add('active');
            });
        });
    }

    setupEventListeners() {
        // Script input
        document.getElementById('scriptInput').addEventListener('input', () => {
            this.parseScript();
        });


        // Controls (generateBtn already set up above)
        // Generate button - triggers AI generation
        document.getElementById('generateBtn').addEventListener('click', () => {
            this.generateAllAssets();
        });

        document.getElementById('playBtn').addEventListener('click', () => {
            this.play();
        });
        document.getElementById('pauseBtn').addEventListener('click', () => {
            this.pause();
        });
        document.getElementById('stopBtn').addEventListener('click', () => {
            this.stop();
        });
        document.getElementById('exportBtn').addEventListener('click', () => {
            document.getElementById('exportSection').style.display = 'block';
            document.getElementById('exportSection').scrollIntoView({ behavior: 'smooth' });
        });

        document.getElementById('startExportBtn').addEventListener('click', () => {
            this.startVideoExport();
        });

        document.getElementById('cancelExportBtn').addEventListener('click', () => {
            this.cancelExport();
        });

        // Settings
        document.getElementById('speedSlider').addEventListener('input', (e) => {
            this.animationSpeed = parseFloat(e.target.value);
            document.getElementById('speedValue').textContent = `${this.animationSpeed.toFixed(1)}x`;
        });
        document.getElementById('panDuration').addEventListener('input', (e) => {
            this.panDuration = parseFloat(e.target.value);
        });

        // Canvas play button
        document.getElementById('playButton').addEventListener('click', () => {
            if (!this.isPlaying) {
                this.play();
            }
        });

        // Timeline click
        document.getElementById('timeline').addEventListener('click', (e) => {
            if (this.animationFrames.length > 0) {
                const rect = e.currentTarget.getBoundingClientRect();
                const clickX = e.clientX - rect.left;
                const percentage = clickX / rect.width;
                this.seekTo(percentage);
            }
        });

        // Voice controls - mythological voice selection
        document.querySelectorAll('input[name="mythologicalVoice"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.selectMythologicalVoice(e.target.value);
                }
            });
        });

        document.getElementById('testVoiceBtn').addEventListener('click', () => {
            this.testVoice();
        });

        document.getElementById('voiceRate').addEventListener('input', (e) => {
            this.voiceRate = parseFloat(e.target.value);
            document.getElementById('voiceRateValue').textContent = `${this.voiceRate.toFixed(1)}x`;
        });

        document.getElementById('voicePitch').addEventListener('input', (e) => {
            this.voicePitch = parseFloat(e.target.value);
            document.getElementById('voicePitchValue').textContent = this.voicePitch.toFixed(1);
        });

        document.getElementById('voiceVolume').addEventListener('input', (e) => {
            this.voiceVolume = parseFloat(e.target.value);
            document.getElementById('voiceVolumeValue').textContent = `${Math.round(this.voiceVolume * 100)}%`;
        });

        document.getElementById('musicVolume').addEventListener('input', (e) => {
            this.musicVolume = parseFloat(e.target.value);
            document.getElementById('musicVolumeValue').textContent = `${Math.round(this.musicVolume * 100)}%`;
            // Update current music volume if playing
            if (this.currentMusic) {
                this.currentMusic.volume = this.musicVolume;
            }
        });

        document.getElementById('enableNarration').addEventListener('change', (e) => {
            this.enableNarration = e.target.checked;
        });

        // Voice source selection (Browser TTS vs AI Voice)
        document.querySelectorAll('input[name="voiceSource"]').forEach(radio => {
            radio.addEventListener('change', (e) => {
                if (e.target.checked) {
                    this.useAIVoice = e.target.value === 'ai';
                    console.log(`Voice source changed to: ${this.useAIVoice ? 'AI' : 'Browser'}`);
                }
            });
        });

        // Image source selection
        document.querySelectorAll('input[name="imageSource"]').forEach(radio => {
            radio.addEventListener('change', () => {});
        });

        // AI provider selection
        document.querySelectorAll('input[name="aiProvider"]').forEach(radio => {
            radio.addEventListener('change', () => {});
        });
    }

    loadVoices() {
        // Load voices when they become available and find mythological voices
        const populateVoices = () => {
            this.voices = this.synthesis.getVoices();
            
            // Find and set mythological voices
            this.findMythologicalVoices();
            
            // Set default to male voice
            const maleRadio = document.querySelector('input[name="mythologicalVoice"][value="male"]');
            if (maleRadio) {
                maleRadio.checked = true;
                this.selectMythologicalVoice('male');
            }
        };

        // Chrome loads voices asynchronously
        if (this.synthesis.onvoiceschanged !== undefined) {
            this.synthesis.onvoiceschanged = populateVoices;
        }
        populateVoices();
        
        // Set default mythological voice settings
        document.getElementById('voiceRate').value = this.voiceRate;
        document.getElementById('voiceRateValue').textContent = `${this.voiceRate.toFixed(1)}x`;
        document.getElementById('voicePitch').value = this.voicePitch;
        document.getElementById('voicePitchValue').textContent = this.voicePitch.toFixed(1);
    }

    findMythologicalVoices() {
        // Hardcoded list of deep mythological voice names to search for
        // These are common deep voice names across different browsers/OS
        
        const deepMaleVoicePatterns = [
            'david', 'daniel', 'james', 'thomas', 'mark', 'richard', 'michael',
            'google uk english male', 'microsoft david', 'alex', 'samantha',
            'en-gb', 'en-us male', 'male', 'deep', 'low'
        ];
        
        const deepFemaleVoicePatterns = [
            'karen', 'samantha', 'victoria', 'zira', 'hazel', 'susan',
            'google uk english female', 'microsoft zira', 'female',
            'en-gb female', 'en-us female'
        ];
        
        // Find the deepest male voice
        let bestMaleVoice = null;
        let bestMaleScore = 0;
        
        // Find the deepest female voice
        let bestFemaleVoice = null;
        let bestFemaleScore = 0;
        
        this.voices.forEach(voice => {
            const voiceNameLower = voice.name.toLowerCase();
            const langLower = voice.lang.toLowerCase();
            
            // Score male voices
            let maleScore = 0;
            deepMaleVoicePatterns.forEach(pattern => {
                if (voiceNameLower.includes(pattern) || langLower.includes(pattern)) {
                    maleScore += 1;
                }
            });
            
            // Prefer lower pitch voices (typically deeper)
            // English voices are preferred for mythological content
            if (langLower.startsWith('en')) {
                maleScore += 2;
            }
            
            if (maleScore > bestMaleScore) {
                bestMaleScore = maleScore;
                bestMaleVoice = voice;
            }
            
            // Score female voices
            let femaleScore = 0;
            deepFemaleVoicePatterns.forEach(pattern => {
                if (voiceNameLower.includes(pattern) || langLower.includes(pattern)) {
                    femaleScore += 1;
                }
            });
            
            if (langLower.startsWith('en')) {
                femaleScore += 2;
            }
            
            if (femaleScore > bestFemaleScore) {
                bestFemaleScore = femaleScore;
                bestFemaleVoice = voice;
            }
        });
        
        // Fallback: if no specific voices found, use first English male/female
        if (!bestMaleVoice) {
            bestMaleVoice = this.voices.find(v => 
                v.lang.toLowerCase().startsWith('en') && 
                (v.name.toLowerCase().includes('male') || !v.name.toLowerCase().includes('female'))
            ) || this.voices.find(v => v.lang.toLowerCase().startsWith('en')) || this.voices[0];
        }
        
        if (!bestFemaleVoice) {
            bestFemaleVoice = this.voices.find(v => 
                v.lang.toLowerCase().startsWith('en') && 
                v.name.toLowerCase().includes('female')
            ) || this.voices.find(v => 
                v.lang.toLowerCase().startsWith('en') && 
                v.name.toLowerCase().includes('karen') || 
                v.name.toLowerCase().includes('samantha')
            ) || bestMaleVoice; // Fallback to male if no female found
        }
        
        // Store mythological voices
        this.mythologicalVoices = {
            male: bestMaleVoice,
            female: bestFemaleVoice
        };
        
        console.log('Mythological voices found:', {
            male: bestMaleVoice?.name,
            female: bestFemaleVoice?.name
        });
    }

    selectMythologicalVoice(gender) {
        if (this.mythologicalVoices && this.mythologicalVoices[gender]) {
            this.selectedVoice = this.mythologicalVoices[gender];
            console.log(`Selected ${gender} mythological voice:`, this.selectedVoice.name);
        } else {
            // Fallback if voices not loaded yet
            console.warn('Mythological voices not loaded yet');
        }
    }

    testVoice() {
        if (!this.selectedVoice) {
            alert('Please select a voice first!');
            return;
        }

        const testText = 'This is a test of the storytelling voice. The narration will sound like this.';
        this.speakText(testText, false);
    }

    speakText(text, waitForCompletion = false, sceneIndex = -1) {
        if (!this.enableNarration || !text) {
            return Promise.resolve();
        }

        // Use AI-generated voice if available and enabled
        if (this.useAIVoice && this.generatedVoices.length > 0 && sceneIndex >= 0) {
            const aiVoice = this.generatedVoices.find(v => v.sceneIndex === sceneIndex);
            if (aiVoice && aiVoice.audioElement) {
                return new Promise((resolve) => {
                    // Stop any currently playing audio and wait for it to fully stop
                    const stopPreviousAudio = () => {
                        return new Promise((stopResolve) => {
                            let stopped = false;
                            
                            // Stop all currently playing voices
                            this.generatedVoices.forEach(v => {
                                if (v.audioElement && !v.audioElement.paused) {
                                    v.audioElement.pause();
                                    v.audioElement.currentTime = 0;
                                }
                            });
                            
                            // Stop current utterance if it's an audio element
                            if (this.currentUtterance && this.currentUtterance instanceof HTMLAudioElement) {
                                if (!this.currentUtterance.paused) {
                                    this.currentUtterance.pause();
                                    this.currentUtterance.currentTime = 0;
                                }
                            }
                            
                            // Cancel any browser TTS
                            this.synthesis.cancel();
                            
                            // Wait a bit longer to ensure audio is fully stopped
                            setTimeout(() => {
                                stopResolve();
                            }, 100);
                        });
                    };
                    
                    stopPreviousAudio().then(() => {
                        const audio = aiVoice.audioElement.cloneNode(); // Clone to allow multiple plays
                        audio.volume = this.voiceVolume;
                        
                        // Update music volume if changed during playback
                        if (this.currentMusic) {
                            this.currentMusic.volume = this.musicVolume || 0.5;
                        }
                        
                        audio.onended = () => {
                            this.currentUtterance = null;
                            resolve();
                        };

                        audio.onerror = (e) => {
                            console.error('AI voice playback error:', e);
                            this.currentUtterance = null;
                            resolve();
                        };

                        this.currentUtterance = audio;
                        audio.play().catch(e => {
                            console.error('Failed to play AI voice:', e);
                            resolve();
                        });

                        if (!waitForCompletion) {
                            resolve();
                        }
                    });
                });
            }
        }

        // Fallback to browser TTS
        if (!this.selectedVoice) {
            return Promise.resolve();
        }

        return new Promise((resolve) => {
            // Cancel any ongoing speech
            this.synthesis.cancel();

            // Stop any AI voice playback
            this.generatedVoices.forEach(v => {
                if (v.audioElement && !v.audioElement.paused) {
                    v.audioElement.pause();
                    v.audioElement.currentTime = 0;
                }
            });

            const utterance = new SpeechSynthesisUtterance(text);
            utterance.voice = this.selectedVoice;
            utterance.rate = this.voiceRate;
            utterance.pitch = this.voicePitch;
            utterance.volume = this.voiceVolume;

            utterance.onend = () => {
                this.currentUtterance = null;
                resolve();
            };

            utterance.onerror = (e) => {
                console.error('Speech synthesis error:', e);
                this.currentUtterance = null;
                resolve();
            };

            this.currentUtterance = utterance;
            this.synthesis.speak(utterance);

            if (!waitForCompletion) {
                resolve();
            }
        });
    }

    resizeCanvas() {
        const wrapper = document.getElementById('canvasWrapper');
        this.canvas.width = wrapper.clientWidth;
        this.canvas.height = wrapper.clientHeight;
        this.draw();
    }

    async generateAllAssets() {
        const script = document.getElementById('scriptInput').value.trim();
        if (!script) {
            alert('Please enter a script first!');
            return;
        }

        if (this.isGenerating) {
            alert('Generation already in progress!');
            return;
        }

        this.isGenerating = true;
        document.getElementById('generateBtn').disabled = true;
        document.getElementById('generateBtn').textContent = 'Generating...';
        document.getElementById('assetsSection').style.display = 'block';

        try {
            // Get scenes: use LLM planning if enabled and API key available, else rule-based parsing
            let scenes;
            const useAIScenePlanning = document.getElementById('useAIScenePlanning')?.checked ?? true;
            const openaiKey = document.getElementById('openaiApiKey')?.value?.trim();
            const geminiKey = document.getElementById('geminiApiKey')?.value?.trim();
            const aiProvider = document.querySelector('input[name="aiProvider"]:checked')?.value || 'openai';

            if (useAIScenePlanning && (openaiKey || geminiKey)) {
                document.getElementById('generateBtn').textContent = 'Planning scenes with AI...';
                try {
                    scenes = await this.planScenesWithLLM(script);
                    console.log('AI-planned scenes:', scenes.length, scenes.map(s => ({ text: s.text?.substring(0, 80), imagePrompt: s.imagePrompt?.substring(0, 60) })));
                } catch (planError) {
                    console.warn('AI scene planning failed, falling back to rule-based parsing:', planError);
                    scenes = this.analyzeScript(script);
                }
                document.getElementById('generateBtn').textContent = 'Generating...';
            } else {
                scenes = this.analyzeScript(script);
            }

            // Log narrative scenes for debugging
            console.log('Parsed scenes (narrative format):', scenes.map(s => ({
                text: s.text.substring(0, 100),
                characters: s.characters,
                setting: s.setting
            })));

            const sentenceItems = this.expandScenesToSentences(scenes);
            console.log('Sentence-level segments (one image per sentence):', sentenceItems.length);

            // LLM creates one image prompt per sentence
            const imagePrompts = await this.getImagePromptsForSentences(script, sentenceItems);
            if (imagePrompts && imagePrompts.length === sentenceItems.length) {
                sentenceItems.forEach((item, i) => {
                    item.imagePrompt = imagePrompts[i] || item.text.substring(0, 100);
                });
            } else {
                sentenceItems.forEach((item) => {
                    if (!item.imagePrompt) item.imagePrompt = item.text.substring(0, 100);
                });
            }

            await this.generateImages(sentenceItems);
            
            // Validate that we have real images (not just placeholders)
            const realImages = this.images.filter(img => !img.isPlaceholder);
            const placeholderCount = this.images.length - realImages.length;
            
            if (placeholderCount > 0) {
                console.warn(`Warning: ${placeholderCount} placeholder images were created. This may indicate image loading issues.`);
                if (placeholderCount === this.images.length) {
                    alert('⚠️ Warning: All images failed to load. The preview will show placeholder images with text. This may be due to CORS restrictions or network issues. For AI-generated images, ensure your API key is valid and the images are accessible.');
                } else {
                    alert(`⚠️ Warning: ${placeholderCount} out of ${this.images.length} images failed to load and were replaced with placeholders.`);
                }
            }
            
            if (this.images.length === 0) {
                alert('❌ No images were generated. Please check your settings and try again.');
                throw new Error('No images generated');
            }
            
            // Generate music based on script mood
            await this.generateMusic(script);
            
            // Generate sound effects
            await this.generateSoundEffects(scenes);
            
            // Generate AI voice if enabled (one per sentence for sync)
            if (this.useAIVoice) {
                await this.generateAIVoices(sentenceItems);
            }

            this.createAnimationWithIntelligentPanning(sentenceItems);
            
            const successMsg = realImages.length === this.images.length 
                ? '✅ All assets generated successfully! Click Play to preview.'
                : `✅ Generated ${realImages.length} real images and ${placeholderCount} placeholders. Click Play to preview.`;
            alert(successMsg);
            document.getElementById('generateBtn').textContent = 'Generate Animation';
            document.getElementById('playBtn').disabled = false;
            document.getElementById('exportBtn').disabled = false;
        } catch (error) {
            console.error('Generation error:', error);
            alert('Generation failed: ' + error.message);
            document.getElementById('generateBtn').textContent = 'Generate Animation';
        } finally {
            this.isGenerating = false;
            document.getElementById('generateBtn').disabled = false;
        }
    }

    analyzeScript(script) {
        const scenes = [];
        
        // Check if script has structured format (Scene markers, characters, etc.)
        const hasStructuredFormat = script.includes('Scene') || script.includes('Setting:') || script.includes('Characters:');
        
        if (hasStructuredFormat) {
            // Parse structured script format
            return this.parseStructuredScript(script);
        } else {
            // Parse simple narrative script
            return this.parseSimpleScript(script);
        }
    }

    /** Collect all user inputs for LLM scene planning */
    getUserInputsForPlanning() {
        return {
            imageSource: document.querySelector('input[name="imageSource"]:checked')?.value || 'unsplash',
            aiProvider: document.querySelector('input[name="aiProvider"]:checked')?.value || 'openai',
            musicStyle: document.querySelector('input[name="musicStyle"]:checked')?.value || 'epic',
            musicSource: document.querySelector('input[name="musicSource"]:checked')?.value || 'royalty-free',
            voiceSource: document.querySelector('input[name="voiceSource"]:checked')?.value || 'browser'
        };
    }

    /** Build prompt for LLM to output how many pictures and what each picture should show */
    buildScenePlanningPrompt(script, userInputs) {
        const systemPrompt = `You are a scene planner for a mythological story animator. Given a script and the user's settings, output a JSON object with exactly one key "scenes" which is an array of scene objects. Each scene object must have:
- "text": string — Full narrative sentence(s) for this scene (used for voice-over and on-screen text). Convert any dialogue to narrative form (e.g. "Krishna said, 'Why do you fear?'").
- "imagePrompt": string — Short visual description for image generation (e.g. "Village of Vrindavan with people making offerings to Indra", "Krishna and villagers talking by Govardhan Hill", "Indra in heaven in fury with storm clouds"). Be specific and visual. One key moment per image.
- "keywords": array of strings — 3-5 search/keywords (lowercase) for this scene, e.g. ["vrindavan", "village", "worship", "indra"].
- "mood": string — One of: "epic", "mystical", "peaceful", "adventure", "dramatic".
- "setting": string — Where the scene takes place (e.g. "Vrindavan village", "Heaven").
- "characters": array of strings — Character names in this scene (e.g. ["Krishna", "Villager 1"]). Empty array if no named characters.
- "isSettingScene": boolean — true if this is an establishing/setting shot (e.g. village, location).
- "isInteractionScene": boolean — true if this scene shows characters talking or interacting.

Decide how many images the story needs: one image per distinct visual moment (e.g. one for the village setting, one for Krishna and villagers talking, one for Indra's fury). Do not create a new image for every single line of dialogue—group dialogue into one or two conversation images per scene block. Output only valid JSON, no markdown or extra text.`;

        const userPrompt = `Script:
---
${script}
---

User settings:
- Image source: ${userInputs.imageSource}
- AI provider: ${userInputs.aiProvider}
- Music style: ${userInputs.musicStyle}
- Music source: ${userInputs.musicSource}
- Voice source: ${userInputs.voiceSource}

Output a JSON object with a "scenes" array. Decide how many pictures are needed and what each picture should show. Output only the JSON object, no other text.`;

        return { systemPrompt, userPrompt };
    }

    /** Call OpenAI or Gemini to plan scenes; returns array of scene objects in app format */
    async planScenesWithLLM(script) {
        const userInputs = this.getUserInputsForPlanning();
        const aiProvider = userInputs.aiProvider;
        const openaiKey = document.getElementById('openaiApiKey')?.value?.trim();
        const geminiKey = document.getElementById('geminiApiKey')?.value?.trim();

        const { systemPrompt, userPrompt } = this.buildScenePlanningPrompt(script, userInputs);
        const fullUserMessage = `${systemPrompt}\n\n${userPrompt}`;

        let rawText = '';

        if (aiProvider === 'openai' && openaiKey) {
            const response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${openaiKey}`
                },
                body: JSON.stringify({
                    model: 'gpt-4o-mini',
                    messages: [
                        { role: 'system', content: 'You output only valid JSON. No markdown, no code fences, no explanation.' },
                        { role: 'user', content: fullUserMessage }
                    ],
                    response_format: { type: 'json_object' },
                    temperature: 0.3
                })
            });
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error?.message || `OpenAI ${response.status}: ${response.statusText}`);
            }
            const data = await response.json();
            rawText = data.choices?.[0]?.message?.content?.trim() || '';
        } else if (geminiKey) {
            const model = 'gemini-1.5-flash';
            const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ parts: [{ text: fullUserMessage }] }],
                    generationConfig: {
                        temperature: 0.3,
                        responseMimeType: 'application/json'
                    }
                })
            });
            if (!response.ok) {
                const err = await response.json().catch(() => ({}));
                throw new Error(err.error?.message || `Gemini ${response.status}: ${response.statusText}`);
            }
            const data = await response.json();
            rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
        } else {
            throw new Error('OpenAI or Gemini API key required for AI scene planning');
        }

        return this.parseLLMScenesResponse(rawText);
    }

    /**
     * LLM creates one image prompt per sentence. Returns array of imagePrompt strings (same length as sentenceItems).
     */
    async getImagePromptsForSentences(script, sentenceItems) {
        const openaiKey = document.getElementById('openaiApiKey')?.value?.trim();
        const geminiKey = document.getElementById('geminiApiKey')?.value?.trim();
        const aiProvider = document.querySelector('input[name="aiProvider"]:checked')?.value || 'openai';
        if (!openaiKey && !geminiKey) return null;

        const sentencesList = sentenceItems.map((s, i) => `[${i}] ${s.text}`).join('\n');
        const systemPrompt = `You are a visual director for a mythological story. For each sentence below, output ONE short image prompt (one line) for generating an illustration. Be specific and visual: characters, setting, mood. Style: indian mythology, epic, cinematic. Output valid JSON only with one key "imagePrompts": array of strings in the same order as the sentences (length must equal number of sentences). Each string: 5-15 words, e.g. "Krishna and villagers at Govardhan Hill, golden light" or "Indra in heaven, dark storm clouds, angry".`;

        const userPrompt = `Script context:\n${script.substring(0, 3000)}\n\nSentences (index then text):\n${sentencesList}\n\nOutput JSON: { "imagePrompts": [ "prompt for sentence 0", "prompt for sentence 1", ... ] }`;

        let rawText = '';
        try {
            if (aiProvider === 'openai' && openaiKey) {
                const res = await fetch('https://api.openai.com/v1/chat/completions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${openaiKey}` },
                    body: JSON.stringify({
                        model: 'gpt-4o-mini',
                        messages: [
                            { role: 'system', content: 'Output only valid JSON. No markdown, no explanation.' },
                            { role: 'user', content: `${systemPrompt}\n\n${userPrompt}` }
                        ],
                        response_format: { type: 'json_object' },
                        temperature: 0.3
                    })
                });
                if (!res.ok) throw new Error(`OpenAI ${res.status}`);
                const data = await res.json();
                rawText = data.choices?.[0]?.message?.content?.trim() || '';
            } else if (geminiKey) {
                const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{ parts: [{ text: `${systemPrompt}\n\n${userPrompt}` }] }],
                        generationConfig: { temperature: 0.3, responseMimeType: 'application/json' }
                    })
                });
                if (!res.ok) throw new Error(`Gemini ${res.status}`);
                const data = await res.json();
                rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
            }
        } catch (e) {
            console.warn('getImagePromptsForSentences failed:', e);
            return null;
        }

        try {
            let jsonStr = rawText.trim();
            const codeMatch = jsonStr.match(/^```(?:json)?\s*([\s\S]*?)```$/);
            if (codeMatch) jsonStr = codeMatch[1].trim();
            const parsed = JSON.parse(jsonStr);
            const prompts = parsed.imagePrompts;
            if (!Array.isArray(prompts) || prompts.length !== sentenceItems.length) return null;
            return prompts.map((p, i) => (typeof p === 'string' ? p.trim() : (sentenceItems[i]?.text || '').substring(0, 80)));
        } catch (e) {
            console.warn('Parse imagePrompts JSON failed:', e);
            return null;
        }
    }

    /** Parse LLM JSON response into scene objects with index, sceneNumber, and fallbacks */
    parseLLMScenesResponse(rawText) {
        let parsed;
        try {
            // Remove possible markdown code fence
            let jsonStr = rawText.trim();
            const codeMatch = jsonStr.match(/^```(?:json)?\s*([\s\S]*?)```$/);
            if (codeMatch) jsonStr = codeMatch[1].trim();
            parsed = JSON.parse(jsonStr);
        } catch (e) {
            console.error('LLM scene JSON parse error:', e);
            console.error('Raw response:', rawText);
            throw new Error('AI returned invalid JSON for scene planning. Try again or turn off "Use AI to plan scenes".');
        }

        const scenes = parsed.scenes;
        if (!Array.isArray(scenes) || scenes.length === 0) {
            throw new Error('AI did not return a "scenes" array. Try again or turn off "Use AI to plan scenes".');
        }

        return scenes.map((s, index) => ({
            text: typeof s.text === 'string' ? s.text.trim() : (s.imagePrompt || 'Scene ' + (index + 1)),
            imagePrompt: typeof s.imagePrompt === 'string' ? s.imagePrompt.trim() : s.text,
            keywords: Array.isArray(s.keywords) ? s.keywords : this.extractKeywords(s.text || s.imagePrompt || ''),
            mood: ['epic', 'mystical', 'peaceful', 'adventure', 'dramatic'].includes(s.mood) ? s.mood : this.determineMood(s.text || ''),
            index,
            sceneNumber: index + 1,
            setting: typeof s.setting === 'string' ? s.setting.trim() : '',
            characters: Array.isArray(s.characters) ? s.characters : [],
            isSettingScene: !!s.isSettingScene,
            isInteractionScene: !!s.isInteractionScene
        }));
    }

    parseStructuredScript(script) {
        const scenes = [];
        const lines = script.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        
        let currentSetting = '';
        let characters = new Set();
        let sceneNumber = 0;
        let currentSceneCharacters = [];
        let narrativeText = '';
        
        // First pass: Extract characters list
        for (const line of lines) {
            if (line.match(/^Characters?:/i)) {
                const charList = line.replace(/^Characters?:\s*/i, '').split(',').map(c => c.trim());
                charList.forEach(char => {
                    if (char && !char.includes('(')) {
                        characters.add(char.split('(')[0].trim());
                    }
                });
            }
        }
        
        // Second pass: Parse script and convert to narrative
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            
            // Skip character list header
            if (line.match(/^Characters?:/i)) {
                continue;
            }
            
            // Detect scene markers
            if (line.match(/^Scene\s+\d+/i) || line.match(/^Setting:/i)) {
                // Save previous scene if exists
                if (narrativeText.trim() || currentSceneCharacters.length > 0) {
                    const sceneText = this.convertToNarrative(narrativeText, currentSceneCharacters, currentSetting);
                    if (sceneText.trim()) {
                        scenes.push({
                            text: sceneText.trim(),
                            keywords: this.extractKeywords(sceneText + ' ' + currentSetting),
                            mood: this.determineMood(sceneText),
                            index: sceneNumber,
                            sceneNumber: sceneNumber + 1,
                            setting: currentSetting,
                            characters: [...currentSceneCharacters]
                        });
                        sceneNumber++;
                    }
                }
                
                // Reset for new scene
                narrativeText = '';
                currentSceneCharacters = [];
                
                // Extract setting
                if (line.includes('Setting:')) {
                    currentSetting = line.replace(/^Setting:\s*/i, '').trim();
                    // Create a scene for the setting
                    scenes.push({
                        text: `In ${currentSetting.toLowerCase()}.`,
                        keywords: this.extractKeywords(currentSetting),
                        mood: this.determineMood(currentSetting),
                        index: sceneNumber,
                        sceneNumber: sceneNumber + 1,
                        setting: currentSetting,
                        characters: [],
                        isSettingScene: true
                    });
                    sceneNumber++;
                }
                continue;
            }
            
            // Extract narrator text
            if (line.match(/^Narrator:/i)) {
                const narratorText = line.replace(/^Narrator:\s*/i, '').trim();
                if (narratorText) {
                    narrativeText += narratorText + ' ';
                }
                continue;
            }
            
            // Extract character dialogue (supports "Villager 1", "Villager 2", "Krishna", "Indra", etc.)
            const charMatch = line.match(/^(?!Narrator:)([A-Z][A-Za-z0-9]*(?:\s+[A-Za-z0-9]+)*)\s*\([^)]*\)?\s*:/);
            if (charMatch) {
                const characterName = charMatch[1].trim();
                const dialogue = line.split(':').slice(1).join(':').trim();
                
                if (dialogue) {
                    // Track characters in current scene
                    if (!currentSceneCharacters.includes(characterName)) {
                        currentSceneCharacters.push(characterName);
                    }
                    
                    // Convert dialogue to narrative format
                    const narrativeDialogue = this.convertDialogueToNarrative(characterName, dialogue);
                    narrativeText += narrativeDialogue + ' ';
                    
                    // If this is a new character interaction, create a scene
                    if (currentSceneCharacters.length > 1) {
                        // Multiple characters talking - create interaction scene
                        const interactionText = this.createInteractionNarrative(currentSceneCharacters, narrativeText);
                        scenes.push({
                            text: interactionText,
                            keywords: this.extractKeywords(interactionText + ' ' + currentSceneCharacters.join(' ')),
                            mood: this.determineMood(interactionText),
                            index: sceneNumber,
                            sceneNumber: sceneNumber + 1,
                            setting: currentSetting,
                            characters: [...currentSceneCharacters],
                            isInteractionScene: true
                        });
                        sceneNumber++;
                        narrativeText = ''; // Reset for next interaction
                        currentSceneCharacters = [characterName]; // Keep current character
                    }
                }
                continue;
            }
            
            // Extract actions
            if (line.match(/^\[Action\]/i) || line.match(/^\[.*\]/)) {
                const action = line.replace(/^\[.*?\]\s*:?\s*/i, '').trim();
                if (action) {
                    narrativeText += action + ' ';
                }
                continue;
            }
            
            // Regular text (narrator or description)
            if (line.length > 10 && !line.match(/^(Moral:|\[Fade|Script:)/i)) {
                narrativeText += line + ' ';
            }
        }
        
        // Add final scene
        if (narrativeText.trim() || currentSceneCharacters.length > 0) {
            const sceneText = this.convertToNarrative(narrativeText, currentSceneCharacters, currentSetting);
            if (sceneText.trim()) {
                scenes.push({
                    text: sceneText.trim(),
                    keywords: this.extractKeywords(sceneText + ' ' + currentSetting),
                    mood: this.determineMood(sceneText),
                    index: sceneNumber,
                    sceneNumber: sceneNumber + 1,
                    setting: currentSetting,
                    characters: [...currentSceneCharacters]
                });
            }
        }
        
        // If no scenes found, fall back to simple parsing
        if (scenes.length === 0) {
            return this.parseSimpleScript(script);
        }
        
        return scenes;
    }

    convertDialogueToNarrative(characterName, dialogue) {
        // Convert dialogue to narrative format
        // "Krishna: Why do you fear?" -> "Krishna asked why they feared."
        const lowerDialogue = dialogue.toLowerCase();
        
        // Remove action descriptions in parentheses
        let cleanDialogue = dialogue.replace(/\([^)]*\)/g, '').trim();
        
        // Detect question
        if (cleanDialogue.includes('?')) {
            return `${characterName} asked, "${cleanDialogue}"`;
        }
        
        // Detect exclamation
        if (cleanDialogue.includes('!')) {
            return `${characterName} exclaimed, "${cleanDialogue}"`;
        }
        
        // Default: said
        return `${characterName} said, "${cleanDialogue}"`;
    }

    createInteractionNarrative(characters, text) {
        // Create narrative for character interactions
        if (characters.length === 2) {
            return `${characters[0]} and ${characters[1]} were talking. ${text}`;
        } else if (characters.length > 2) {
            const lastChar = characters[characters.length - 1];
            const others = characters.slice(0, -1).join(', ');
            return `${others}, and ${lastChar} were discussing. ${text}`;
        }
        return text;
    }

    convertToNarrative(narrativeText, characters, setting) {
        let result = narrativeText.trim();
        
        // Add setting context if available
        if (setting && !result.toLowerCase().includes(setting.toLowerCase())) {
            result = `In ${setting.toLowerCase()}, ${result}`;
        }
        
        // Add character context
        if (characters.length > 0 && !result.toLowerCase().includes(characters[0].toLowerCase())) {
            const charContext = characters.length === 1 
                ? `${characters[0]} was there. `
                : `${characters.join(' and ')} were present. `;
            result = charContext + result;
        }
        
        return result;
    }

    parseSimpleScript(script) {
        // Split script into sentences/segments
        const sentences = script.split(/[.!?]+/).filter(s => s.trim().length > 0);
        const scenes = [];
        
        sentences.forEach((sentence, index) => {
            const trimmed = sentence.trim();
            if (trimmed.length < 5) return; // Skip very short sentences
            
            // Extract keywords for image search
            const keywords = this.extractKeywords(trimmed);
            
            // Determine scene mood/emotion
            const mood = this.determineMood(trimmed);
            
            scenes.push({
                text: trimmed,
                keywords: keywords,
                mood: mood,
                index: index
            });
        });
        
        return scenes;
    }

    /**
     * Split each scene's text into sentences so we get one image and one segment per sentence.
     * Returns array of sentence-level items with same shape as scene (text, keywords, mood, etc.).
     */
    expandScenesToSentences(scenes) {
        const items = [];
        let globalIndex = 0;
        for (let s = 0; s < scenes.length; s++) {
            const scene = scenes[s];
            const text = (scene.text || '').replace(/\s+/g, ' ').trim();
            if (!text) continue;
            // Split on sentence-ending punctuation followed by space or end
            const sentences = text.split(/(?<=[.!?])\s+/).map(t => t.trim()).filter(t => t.length > 0);
            if (sentences.length === 0) {
                items.push({
                    ...scene,
                    text,
                    index: globalIndex,
                    sceneIndex: globalIndex,
                    sceneNumber: s + 1,
                    parentSceneIndex: s
                });
                globalIndex++;
                continue;
            }
            for (let i = 0; i < sentences.length; i++) {
                const sentence = sentences[i];
                items.push({
                    text: sentence,
                    keywords: scene.keywords || this.extractKeywords(sentence),
                    mood: scene.mood || this.determineMood(sentence),
                    index: globalIndex,
                    sceneIndex: globalIndex,
                    sceneNumber: globalIndex + 1,
                    parentSceneIndex: s,
                    setting: scene.setting,
                    characters: scene.characters || [],
                    imagePrompt: sentence.substring(0, 100),
                    isSettingScene: scene.isSettingScene && i === 0,
                    isInteractionScene: scene.isInteractionScene
                });
                globalIndex++;
            }
        }
        return items;
    }

    extractKeywords(text) {
        // Extract important nouns and adjectives for image search
        const mythologicalKeywords = [
            'rama', 'sita', 'krishna', 'shiva', 'vishnu', 'lakshmi', 'durga', 'ganesh', 'indra',
            'palace', 'temple', 'forest', 'mountain', 'hill', 'river', 'garden', 'kingdom', 'village',
            'golden', 'divine', 'ancient', 'sacred', 'holy', 'beautiful', 'shimmering',
            'storm', 'rain', 'lightning', 'cloud', 'heaven', 'vrindavan', 'govardhan',
            'cow', 'cows', 'farmer', 'farmers', 'villager', 'villagers', 'deva', 'devas'
        ];
        
        const lowerText = text.toLowerCase();
        const foundKeywords = mythologicalKeywords.filter(kw => lowerText.includes(kw));
        
        // Extract character names (capitalized words that appear at start of sentences or after "said", "asked", etc.)
        const characterNames = [];
        const namePattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/g;
        const matches = text.match(namePattern) || [];
        matches.forEach(match => {
            const name = match.trim();
            // Filter out common words that aren't names
            if (!['The', 'In', 'On', 'At', 'A', 'An', 'And', 'But', 'Or', 'For', 'With', 'From'].includes(name)) {
                if (name.length > 2 && !characterNames.includes(name.toLowerCase())) {
                    characterNames.push(name.toLowerCase());
                }
            }
        });
        
        // Extract action keywords
        const actionKeywords = [];
        if (lowerText.includes('lift') || lowerText.includes('hold') || lowerText.includes('carry')) {
            actionKeywords.push('lifting');
        }
        if (lowerText.includes('storm') || lowerText.includes('rain') || lowerText.includes('thunder')) {
            actionKeywords.push('storm');
        }
        if (lowerText.includes('protect') || lowerText.includes('shelter')) {
            actionKeywords.push('protection');
        }
        if (lowerText.includes('bow') || lowerText.includes('kneel')) {
            actionKeywords.push('bowing');
        }
        if (lowerText.includes('talk') || lowerText.includes('conversation') || lowerText.includes('discuss')) {
            actionKeywords.push('conversation');
        }
        
        // Combine keywords - prioritize character names and mythological keywords
        const allKeywords = [...characterNames.slice(0, 2), ...foundKeywords, ...actionKeywords];
        
        // If no mythological keywords, extract main nouns and important words
        if (allKeywords.length === 0) {
            // Extract capitalized words (likely proper nouns or important terms)
            const capitalizedWords = text.match(/\b[A-Z][a-z]+\b/g) || [];
            const importantWords = text.split(/\s+/)
                .filter(w => w.length > 4 && !['that', 'this', 'with', 'from', 'they', 'them', 'there', 'their'].includes(w.toLowerCase()))
                .slice(0, 3);
            
            return [...capitalizedWords.slice(0, 2), ...importantWords].slice(0, 3);
        }
        
        return allKeywords.slice(0, 5); // Return up to 5 keywords for better image matching
    }

    determineMood(text) {
        const lowerText = text.toLowerCase();
        
        if (lowerText.match(/(battle|war|fight|anger|fury)/)) return 'dramatic';
        if (lowerText.match(/(peace|calm|serene|tranquil|beautiful)/)) return 'peaceful';
        if (lowerText.match(/(mystery|secret|hidden|dark)/)) return 'mystical';
        if (lowerText.match(/(adventure|journey|quest|travel)/)) return 'adventure';
        if (lowerText.match(/(divine|sacred|holy|god|goddess)/)) return 'epic';
        
        return 'mystical'; // Default for mythological content
    }

    async generateImages(scenes) {
        const imageSource = document.querySelector('input[name="imageSource"]:checked').value;
        this.images = [];
        this.generatedImages = [];
        
        const grid = document.getElementById('imagePreviewGrid');
        grid.innerHTML = '<p>🔄 Generating images... This may take a moment.</p>';
        
        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];
            
            // Build enhanced search query: prefer LLM imagePrompt when present
            let searchQuery = '';
            if (scene.imagePrompt && scene.imagePrompt.trim()) {
                searchQuery = scene.imagePrompt.trim();
            } else {
                const queryParts = [];
                if (scene.setting) queryParts.push(scene.setting);
                if (scene.isInteractionScene && scene.characters && scene.characters.length > 0) {
                    queryParts.push(scene.characters.join(' and '));
                    queryParts.push('talking', 'conversation');
                } else if (scene.characters && scene.characters.length === 1) {
                    queryParts.push(scene.characters[0]);
                }
                if (scene.keywords && scene.keywords.length > 0) queryParts.push(...scene.keywords);
                if (scene.isSettingScene) queryParts.push('village', 'landscape', 'scene');
                searchQuery = queryParts.join(' ');
            }
            if (!searchQuery) {
                // Fallback to scene text
                searchQuery = scene.text.substring(0, 100);
            }
            searchQuery += ' indian mythology epic cinematic';
            
            // Update progress
            grid.innerHTML = `<p>🔄 Generating image ${i + 1} of ${scenes.length}...</p>`;
            
            try {
                let imageUrl;
                
                if (imageSource === 'unsplash') {
                    imageUrl = await this.fetchUnsplashImage(searchQuery);
                } else if (imageSource === 'pexels') {
                    imageUrl = await this.fetchPexelsImage(searchQuery);
                } else if (imageSource === 'ai') {
                    const aiProvider = document.querySelector('input[name="aiProvider"]:checked')?.value || 'openai';
                    const providerName = aiProvider === 'gemini' ? 'Gemini Imagen' : 'DALL-E';
                    grid.innerHTML = `<p>🤖 Generating AI image ${i + 1} of ${scenes.length} with ${providerName}... (this may take 10-20 seconds)</p>`;
                    try {
                        imageUrl = await this.generateAIImage(searchQuery, aiProvider);
                    } catch (aiError) {
                        console.error('AI generation error:', aiError);
                        // Show error but continue with placeholder
                        grid.innerHTML = `<p>⚠️ AI generation failed: ${aiError.message}. Using placeholder image.</p>`;
                        imageUrl = null; // Will trigger placeholder creation
                    }
                }
                
                if (imageUrl) {
                    // For AI-generated images, handle base64 or URL
                    let finalImageUrl = imageUrl;
                    if (imageSource === 'ai') {
                        // Check if it's already a base64 data URL (from DALL-E b64_json response)
                        if (imageUrl.startsWith('data:image/')) {
                            console.log(`Using base64 image data for scene ${i + 1} (no CORS issues)`);
                            finalImageUrl = imageUrl;
                        } else {
                            // It's a URL - try to load as blob via CORS proxy
                            try {
                                console.log(`Loading AI image as blob for scene ${i + 1}...`);
                                finalImageUrl = await this.loadImageAsBlob(imageUrl);
                                console.log(`Successfully converted to blob URL for scene ${i + 1}`);
                            } catch (blobError) {
                                // Handle AbortError gracefully
                                if (blobError.name === 'AbortError' || blobError.message.includes('aborted')) {
                                    console.debug(`Image fetch aborted for scene ${i + 1} (likely cancelled)`);
                                    // Use placeholder if fetch was aborted
                                    this.createPlaceholderImage(scene, i);
                                    continue; // Skip to next scene
                                }
                                console.warn(`Blob loading failed, using direct URL:`, blobError);
                                // Continue with direct URL as fallback
                            }
                        }
                    }
                    
                    const img = new Image();
                    // For AI-generated images loaded as blob, no CORS needed
                    // For other sources, set crossOrigin for proper CORS handling
                    if (imageSource !== 'ai' || finalImageUrl === imageUrl) {
                        img.crossOrigin = 'anonymous';
                    }
                    
                    // Create a promise to handle image loading
                    await new Promise((resolve, reject) => {
                        const timeout = setTimeout(() => {
                            console.warn(`Image load timeout for scene ${i + 1}`);
                            // Don't create placeholder on timeout - try to use image anyway
                            // The image might still load, just slowly
                            resolve();
                        }, 30000); // 30 second timeout
                        
                        img.onload = () => {
                            clearTimeout(timeout);
                            console.log(`Successfully loaded image for scene ${i + 1}:`, finalImageUrl);
                            // Verify image actually loaded (has dimensions)
                            if (img.width > 0 && img.height > 0) {
                                this.images.push({
                                    element: img,
                                    name: `Scene ${i + 1}`,
                                    scene: scene,
                                    isPlaceholder: false,
                                    originalUrl: imageUrl,
                                    blobUrl: finalImageUrl !== imageUrl ? finalImageUrl : null
                                });
                                this.generatedImages.push({
                                    url: imageUrl,
                                    scene: scene
                                });
                                this.updateImagePreview();
                                resolve();
                            } else {
                                console.warn(`Image loaded but has zero dimensions for scene ${i + 1}`);
                                this.createPlaceholderImage(scene, i);
                                resolve();
                            }
                        };
                        img.onerror = (error) => {
                            clearTimeout(timeout);
                            // Don't log AbortError as it's usually expected (navigation, cancellation)
                            if (!error || (error.name !== 'AbortError' && !error.message?.includes('aborted'))) {
                                console.error(`Failed to load image for scene ${i + 1}:`, error, finalImageUrl);
                            }
                            // For AI images, try direct URL if blob failed
                            if (imageSource === 'ai' && finalImageUrl !== imageUrl) {
                                console.log('Retrying AI image with direct URL...');
                                const retryImg = new Image();
                                retryImg.onload = () => {
                                    if (retryImg.width > 0 && retryImg.height > 0) {
                                        this.images.push({
                                            element: retryImg,
                                            name: `Scene ${i + 1}`,
                                            scene: scene,
                                            isPlaceholder: false,
                                            originalUrl: imageUrl
                                        });
                                        this.generatedImages.push({
                                            url: imageUrl,
                                            scene: scene
                                        });
                                        this.updateImagePreview();
                                        resolve();
                                    } else {
                                        this.createPlaceholderImage(scene, i);
                                        resolve();
                                    }
                                };
                                retryImg.onerror = () => {
                                    console.error(`Direct URL retry also failed for scene ${i + 1}`);
                                    this.createPlaceholderImage(scene, i);
                                    resolve();
                                };
                                retryImg.src = imageUrl;
                            } else {
                                this.createPlaceholderImage(scene, i);
                                resolve(); // Continue even if image fails
                            }
                        };
                        img.src = finalImageUrl;
                    });
                } else {
                    this.createPlaceholderImage(scene, i);
                }
                
                // Delay between requests to avoid rate limiting
                const delay = imageSource === 'ai' ? 2000 : 300;
                await new Promise(resolve => setTimeout(resolve, delay));
            } catch (error) {
                console.error(`Error generating image for scene ${i + 1}:`, error);
                this.createPlaceholderImage(scene, i);
            }
        }

        // Retry last image once if it failed (last image often fails due to rate limit or timeout)
        if (scenes.length > 0 && this.images.length === scenes.length && imageSource === 'ai') {
            const lastImg = this.images[this.images.length - 1];
            if (lastImg && lastImg.isPlaceholder) {
                const idx = scenes.length - 1;
                const scene = scenes[idx];
                const searchQuery = (scene.imagePrompt && scene.imagePrompt.trim() ? scene.imagePrompt : (scene.text || '').substring(0, 100)) + ' indian mythology epic cinematic';
                grid.innerHTML = `<p>🔄 Retrying last image (${idx + 1})...</p>`;
                try {
                    const aiProvider = document.querySelector('input[name="aiProvider"]:checked')?.value || 'openai';
                    const imageUrl = await this.generateAIImage(searchQuery, aiProvider);
                    if (imageUrl) {
                        let finalImageUrl = imageUrl.startsWith('data:image/') ? imageUrl : await this.loadImageAsBlob(imageUrl).catch(() => imageUrl);
                        const retryImg = new Image();
                        retryImg.crossOrigin = finalImageUrl === imageUrl ? 'anonymous' : undefined;
                        await new Promise((resolve) => {
                            const t = setTimeout(resolve, 25000);
                            retryImg.onload = () => { clearTimeout(t); resolve(); };
                            retryImg.onerror = () => { clearTimeout(t); resolve(); };
                            retryImg.src = finalImageUrl;
                        });
                        if (retryImg.width > 0 && retryImg.height > 0) {
                            this.images[this.images.length - 1] = { element: retryImg, name: `Scene ${idx + 1}`, scene, isPlaceholder: false, originalUrl: imageUrl, blobUrl: finalImageUrl !== imageUrl ? finalImageUrl : null };
                            this.generatedImages[this.generatedImages.length - 1] = { url: imageUrl, scene };
                            this.updateImagePreview();
                        }
                    }
                } catch (e) {
                    console.warn('Last image retry failed:', e);
                }
            }
        }

        grid.innerHTML = `<p>✅ Generated ${this.images.length} images!</p>`;
    }

    async fetchUnsplashImage(query) {
        const apiKey = document.getElementById('unsplashApiKey').value;
        const accessKey = apiKey || 'YOUR_UNSPLASH_ACCESS_KEY'; // Demo key
        
        try {
            // Use Unsplash Source API (no key needed for demo)
            const encodedQuery = encodeURIComponent(query);
            const url = `https://source.unsplash.com/1920x1080/?${encodedQuery}`;
            return url;
        } catch (error) {
            console.error('Unsplash error:', error);
            return null;
        }
    }

    async fetchPexelsImage(query) {
        try {
            // Pexels free API endpoint
            const encodedQuery = encodeURIComponent(query);
            // Using a proxy or direct image service
            const url = `https://images.pexels.com/photos/random?query=${encodedQuery}`;
            // For demo, use Unsplash as fallback
            return await this.fetchUnsplashImage(query);
        } catch (error) {
            console.error('Pexels error:', error);
            return null;
        }
    }

    async loadImageAsBlob(imageUrl) {
        // Fetch image as blob to handle CORS better for canvas drawing
        // DALL-E images are hosted on Azure blob storage which has CORS restrictions
        // Use a CORS proxy to fetch the image
        try {
            // Check if this is a DALL-E/Azure blob URL
            const isAzureBlob = imageUrl.includes('blob.core.windows.net') || imageUrl.includes('oaidalleapiprodscus');
            
            let fetchUrl = imageUrl;
            if (isAzureBlob) {
                // Use a CORS proxy for Azure blob storage URLs
                // Using a public CORS proxy service
                const proxyUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(imageUrl)}`;
                fetchUrl = proxyUrl;
                console.log('Using CORS proxy for Azure blob storage URL');
            }
            
            const response = await fetch(fetchUrl, { 
                mode: 'cors',
                cache: 'no-cache'
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const blob = await response.blob();
            
            // Verify it's an image blob
            if (!blob.type.startsWith('image/')) {
                throw new Error('Response is not an image');
            }
            
            const blobUrl = URL.createObjectURL(blob);
            console.log('Successfully loaded image as blob:', blob.type);
            return blobUrl;
        } catch (error) {
            // Handle AbortError gracefully
            if (error.name === 'AbortError' || error.message.includes('aborted')) {
                console.warn('Image fetch was aborted (likely due to navigation or cancellation)');
                throw error; // Re-throw to let caller handle
            }
            
            console.error('Failed to load image as blob:', error);
            
            // Try alternative CORS proxy if first one failed
            if (imageUrl.includes('blob.core.windows.net') || imageUrl.includes('oaidalleapiprodscus')) {
                try {
                    console.log('Trying alternative CORS proxy...');
                    const altProxyUrl = `https://corsproxy.io/?${encodeURIComponent(imageUrl)}`;
                    const response = await fetch(altProxyUrl, { mode: 'cors' });
                    if (response.ok) {
                        const blob = await response.blob();
                        if (blob.type.startsWith('image/')) {
                            return URL.createObjectURL(blob);
                        }
                    }
                } catch (altError) {
                    // Handle AbortError in fallback too
                    if (altError.name === 'AbortError' || altError.message.includes('aborted')) {
                        console.warn('Alternative proxy fetch was aborted');
                        throw altError;
                    }
                    console.error('Alternative proxy also failed:', altError);
                }
            }
            
            // Final fallback: return original URL (may not work due to CORS)
            console.warn('Falling back to direct URL (may have CORS issues)');
            return imageUrl;
        }
    }

    async generateAIImage(query, provider = 'openai') {
        if (provider === 'gemini') {
            return await this.generateGeminiImage(query);
        } else {
            return await this.generateOpenAIImage(query);
        }
    }

    async generateOpenAIImage(query) {
        const apiKey = document.getElementById('openaiApiKey').value.trim();
        if (!apiKey) {
            throw new Error('OpenAI API key required for AI image generation');
        }
        
        // Validate API key format
        if (!apiKey.startsWith('sk-')) {
            throw new Error('Invalid API key format. OpenAI keys should start with "sk-"');
        }
        
        try {
            // Enhance query for mythological context
            const enhancedQuery = `${query}, indian mythology, epic, cinematic, high quality, detailed, 4k`;
            
            console.log('Calling OpenAI DALL-E API with prompt:', enhancedQuery);
            
            // Call OpenAI DALL-E API
            const response = await fetch('https://api.openai.com/v1/images/generations', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },
                body: JSON.stringify({
                    model: 'dall-e-3',
                    prompt: enhancedQuery.substring(0, 4000), // DALL-E 3 has a 4000 character limit
                    n: 1,
                    size: '1024x1024',
                    quality: 'standard',
                    response_format: 'b64_json' // Request base64 to avoid CORS issues
                })
            });
            
            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                const errorMessage = errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`;
                
                // Provide helpful error messages
                if (response.status === 401) {
                    throw new Error('Invalid API key. Please check your OpenAI API key.');
                } else if (response.status === 429) {
                    throw new Error('Rate limit exceeded. Please wait a moment and try again.');
                } else if (response.status === 400) {
                    throw new Error(`Invalid request: ${errorMessage}`);
                } else {
                    throw new Error(`API error: ${errorMessage}`);
                }
            }
            
            const data = await response.json();
            
            if (data.data && data.data.length > 0) {
                // DALL-E 3 returns either 'url' (for public URLs) or 'b64_json' (base64 encoded)
                const imageData = data.data[0];
                
                if (imageData.b64_json) {
                    // If base64 is provided, use it directly (no CORS issues)
                    console.log('Using base64 image data from DALL-E response');
                    const base64Image = `data:image/png;base64,${imageData.b64_json}`;
                    return base64Image;
                } else if (imageData.url) {
                    // URL provided - will need CORS proxy for Azure blob storage
                    console.log('Using image URL from DALL-E response:', imageData.url);
                    return imageData.url;
                } else {
                    throw new Error('No image URL or base64 data in response from OpenAI');
                }
            } else {
                throw new Error('No image data in response from OpenAI');
            }
        } catch (error) {
            console.error('OpenAI API error:', error);
            
            // Don't automatically fallback - let user know about the error
            if (error.message.includes('Failed to fetch') || error.message.includes('CORS')) {
                throw new Error('CORS error: Cannot call OpenAI API directly from browser. Consider using a proxy server or backend.');
            }
            
            throw error; // Re-throw to let caller handle
        }
    }

    async generateGeminiImage(query) {
        const apiKey = document.getElementById('geminiApiKey').value.trim();
        if (!apiKey) {
            throw new Error('Google Gemini API key required for AI image generation');
        }
        
        // Validate API key format (Gemini keys typically start with AIza)
        if (!apiKey.startsWith('AIza')) {
            console.warn('Gemini API key format may be incorrect. Keys usually start with "AIza"');
        }
        
        try {
            // Enhance query for mythological context
            const enhancedQuery = `${query}, indian mythology, epic, cinematic, high quality, detailed, 4k`;
            
            console.log('Calling Google Gemini/Imagen API with prompt:', enhancedQuery);
            
            // Note: Google's Imagen API requires Vertex AI which needs server-side authentication
            // For browser-based usage, we need to use a backend proxy
            // Here we'll try to use Google's Generative AI API endpoint if available
            
            // Option 1: Try using a backend proxy endpoint (if you have one set up)
            const backendProxyUrl = localStorage.getItem('geminiProxyUrl') || null;
            
            if (backendProxyUrl) {
                console.log('Using backend proxy for Gemini Imagen');
                const response = await fetch(backendProxyUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        prompt: enhancedQuery,
                        apiKey: apiKey,
                        provider: 'gemini'
                    })
                });
                
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.error || `HTTP ${response.status}: ${response.statusText}`);
                }
                
                const data = await response.json();
                if (data.base64Image) {
                    return `data:image/png;base64,${data.base64Image}`;
                } else if (data.imageUrl) {
                    return data.imageUrl;
                } else {
                    throw new Error('No image data in response from backend proxy');
                }
            }
            
            // Option 2: Try using Google's Generative AI API (Gemini) for text-to-image
            // Note: This is experimental and may not work directly from browser
            // Imagen requires Vertex AI which needs OAuth2 server-side authentication
            
            // For now, provide helpful error message with instructions
            const errorMsg = `Gemini Imagen requires Vertex AI setup with server-side authentication.\n\n` +
                `Options:\n` +
                `1. Use OpenAI DALL-E for browser-based image generation (recommended)\n` +
                `2. Set up a backend proxy for Vertex AI Imagen\n` +
                `3. Use Unsplash/Pexels for free image sources\n\n` +
                `To use Gemini Imagen, you'll need:\n` +
                `- A Google Cloud Project with Vertex AI enabled\n` +
                `- A backend server to handle OAuth2 authentication\n` +
                `- Set the proxy URL in localStorage: localStorage.setItem('geminiProxyUrl', 'YOUR_PROXY_URL')`;
            
            throw new Error(errorMsg);
            
        } catch (error) {
            console.error('Gemini API error:', error);
            throw error;
        }
    }

    createPlaceholderImage(scene, index) {
        console.warn(`Creating placeholder image for scene ${index + 1} - this should not happen if images loaded correctly`);
        const canvas = document.createElement('canvas');
        canvas.width = 1920;
        canvas.height = 1080;
        const ctx = canvas.getContext('2d');
        
        // Create gradient background
        const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
        gradient.addColorStop(0, '#8B4513');
        gradient.addColorStop(1, '#D4AF37');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        
        // Add text
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 48px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(scene.text.substring(0, 50), canvas.width / 2, canvas.height / 2);
        
        const img = new Image();
        img.src = canvas.toDataURL();
        img.onload = () => {
            this.images.push({
                element: img,
                name: `Scene ${index + 1} (Placeholder)`,
                scene: scene,
                isPlaceholder: true
            });
            this.updateImagePreview();
        };
    }

    updateImagePreview() {
        const grid = document.getElementById('imagePreviewGrid');
        if (this.images.length === 0) {
            grid.innerHTML = '<p>No images generated yet</p>';
            return;
        }
        
        grid.innerHTML = '';
        
        this.images.forEach((imgData, index) => {
            const item = document.createElement('div');
            item.className = 'image-preview-item';
            
            // Create download button
            const downloadBtn = document.createElement('button');
            downloadBtn.className = 'btn btn-small';
            downloadBtn.textContent = '📥 Download';
            downloadBtn.style.marginTop = '5px';
            downloadBtn.onclick = () => this.downloadImage(imgData, index);
            
            item.innerHTML = `
                <img src="${imgData.element.src}" alt="${imgData.name}">
                <div class="image-label">Scene ${index + 1}</div>
            `;
            item.appendChild(downloadBtn);
            grid.appendChild(item);
        });
    }

    downloadImage(imgData, index) {
        // Convert image to blob and download
        const img = imgData.element;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        
        canvas.toBlob((blob) => {
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `scene-${index + 1}-${Date.now()}.png`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }, 'image/png');
    }

    handleImageUpload(event) {
        const files = event.target.files;
        if (!files || files.length === 0) return;
        
        Array.from(files).forEach((file, fileIndex) => {
            if (!file.type.startsWith('image/')) {
                alert(`${file.name} is not an image file.`);
                return;
            }
            
            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = () => {
                    // Add uploaded image to the images array
                    const sceneIndex = this.images.length;
                    this.images.push({
                        element: img,
                        name: `Uploaded Image ${fileIndex + 1}`,
                        scene: { text: `Custom uploaded image: ${file.name}` },
                        isPlaceholder: false,
                        isUploaded: true,
                        originalFile: file.name
                    });
                    
                    this.generatedImages.push({
                        url: e.target.result,
                        scene: { text: `Custom uploaded image: ${file.name}` }
                    });
                    
                    this.updateImagePreview();
                    console.log(`Uploaded image ${fileIndex + 1}: ${file.name}`);
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);
        });
        
        // Reset input so same file can be uploaded again if needed
        event.target.value = '';
    }

    async generateMusic(script) {
        const musicStyle = document.querySelector('input[name="musicStyle"]:checked').value;
        const musicSource = document.querySelector('input[name="musicSource"]:checked')?.value || 'royalty-free';
        const mood = this.determineMood(script);
        
        // Handle "none" option
        if (musicStyle === 'none') {
            this.backgroundMusic = null;
            const musicPreview = document.getElementById('musicPreview');
            musicPreview.innerHTML = `
                <p>🔇 No background music selected</p>
                <p style="color: var(--text-secondary); font-size: 0.9em;">The animation will play without background music.</p>
            `;
            return;
        }
        
        const musicPreview = document.getElementById('musicPreview');
        
        // Generate AI music if selected
        if (musicSource === 'ai') {
            try {
                musicPreview.innerHTML = '<p>🤖 Generating AI music... This may take 30-60 seconds.</p>';
                const aiMusicUrl = await this.generateAIMusic(script, musicStyle, mood);
                if (aiMusicUrl) {
                    this.backgroundMusic = aiMusicUrl;
                    musicPreview.innerHTML = `
                        <p>✅ AI-Generated: ${musicStyle.charAt(0).toUpperCase() + musicStyle.slice(1)} style music</p>
                        <audio controls src="${this.backgroundMusic}" style="width: 100%; margin-top: 10px;"></audio>
                        <p style="color: var(--text-secondary); font-size: 0.85em; margin-top: 5px;">🎵 Music generated by AI based on your script</p>
                    `;
                } else {
                    // Fallback to royalty-free
                    this.generateRoyaltyFreeMusic(musicStyle, mood);
                }
            } catch (error) {
                console.error('AI music generation failed:', error);
                musicPreview.innerHTML = `<p>⚠️ AI music generation failed: ${error.message}. Using royalty-free music instead.</p>`;
                // Fallback to royalty-free music
                this.generateRoyaltyFreeMusic(musicStyle, mood);
            }
        } else {
            // Use royalty-free music
            this.generateRoyaltyFreeMusic(musicStyle, mood);
        }
    }

    generateRoyaltyFreeMusic(musicStyle, mood) {
        // Use royalty-free music from various sources
        const musicUrls = {
            'epic': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
            'mystical': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
            'peaceful': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
            'adventure': 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3'
        };
        
        const selectedStyle = musicStyle || mood;
        this.backgroundMusic = musicUrls[selectedStyle] || musicUrls['mystical'];
        
        // Update music preview
        const musicPreview = document.getElementById('musicPreview');
        musicPreview.innerHTML = `
            <p>🎵 Selected: ${selectedStyle.charAt(0).toUpperCase() + selectedStyle.slice(1)} style music (Royalty-Free)</p>
            <audio controls src="${this.backgroundMusic}" style="width: 100%; margin-top: 10px;"></audio>
        `;
    }

    async generateAIMusic(script, style, mood) {
        const apiKey = document.getElementById('sunoApiKey').value.trim();
        
        // Build music prompt based on script, style, and mood
        const musicPrompt = this.buildMusicPrompt(script, style, mood);
        
        console.log('Generating AI music with prompt:', musicPrompt);
        
        // Note: Suno API requires server-side setup due to CORS and authentication
        // For browser-based usage, we'll need a backend proxy
        
        // Check if backend proxy is configured
        const sunoProxyUrl = localStorage.getItem('sunoProxyUrl') || null;
        
        if (sunoProxyUrl) {
            try {
                const response = await fetch(sunoProxyUrl, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                        prompt: musicPrompt,
                        style: style,
                        duration: 60, // 60 seconds
                        apiKey: apiKey
                    })
                });
                
                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }
                
                const data = await response.json();
                if (data.audioUrl || data.url) {
                    return data.audioUrl || data.url;
                } else if (data.audio) {
                    // Base64 audio
                    return `data:audio/mpeg;base64,${data.audio}`;
                } else {
                    throw new Error('No audio URL in response');
                }
            } catch (error) {
                console.error('Suno API proxy error:', error);
                throw error;
            }
        }
        
        // If no proxy, try direct API call (may fail due to CORS)
        if (apiKey) {
            try {
                // Suno API endpoint (this may require CORS proxy)
                const response = await fetch('https://api.suno.ai/v1/music/generate', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        prompt: musicPrompt,
                        style: style,
                        duration: 60
                    })
                });
                
                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    throw new Error(errorData.error?.message || `HTTP ${response.status}`);
                }
                
                const data = await response.json();
                if (data.audio_url || data.url) {
                    return data.audio_url || data.url;
                } else {
                    throw new Error('No audio URL in response from Suno API');
                }
            } catch (error) {
                // If direct API fails, provide helpful error
                if (error.message.includes('CORS') || error.message.includes('Failed to fetch')) {
                    throw new Error('Suno API requires a backend proxy due to CORS restrictions. Set up a proxy or use royalty-free music.');
                }
                throw error;
            }
        } else {
            throw new Error('Suno API key required for AI music generation. Please enter your API key or use royalty-free music.');
        }
    }

    buildMusicPrompt(script, style, mood) {
        // Build a descriptive prompt for AI music generation
        const styleDescriptions = {
            'epic': 'epic, dramatic, orchestral, cinematic, powerful, grand',
            'mystical': 'mystical, spiritual, ethereal, ambient, mysterious, enchanting',
            'peaceful': 'peaceful, serene, calm, gentle, soothing, tranquil',
            'adventure': 'adventure, energetic, exciting, upbeat, adventurous, dynamic'
        };
        
        const styleDesc = styleDescriptions[style] || styleDescriptions['mystical'];
        
        // Extract key themes from script
        // Create a temporary scene object for keyword extraction
        const tempScene = { text: script.substring(0, 500) };
        const scriptKeywords = this.extractKeywords(tempScene.text);
        const themeWords = scriptKeywords.slice(0, 3).join(', ');
        
        // Build prompt
        let prompt = `${styleDesc} background music`;
        
        if (themeWords) {
            prompt += ` inspired by ${themeWords}`;
        }
        
        prompt += `, indian mythology, instrumental, no vocals, ${mood} mood, cinematic quality, 60 seconds`;
        
        return prompt;
    }

    async generateSoundEffects(scenes) {
        this.soundEffects = [];
        const effectsPreview = document.getElementById('effectsPreview');
        effectsPreview.innerHTML = '<p>Generating sound effects...</p>';
        
        // Generate sound effects based on scene content
        const effects = [];
        scenes.forEach((scene, index) => {
            const effectType = this.determineSoundEffect(scene.text);
            if (effectType) {
                effects.push({
                    type: effectType,
                    scene: index,
                    text: scene.text.substring(0, 30)
                });
            }
        });
        
        this.soundEffects = effects;
        
        // Update preview
        if (effects.length > 0) {
            effectsPreview.innerHTML = `
                <p>🎵 Generated ${effects.length} sound effects:</p>
                <ul>
                    ${effects.map(e => `<li>Scene ${e.scene + 1}: ${e.type}</li>`).join('')}
                </ul>
            `;
        } else {
            effectsPreview.innerHTML = '<p>No sound effects needed for this script</p>';
        }
    }

    determineSoundEffect(text) {
        const lowerText = text.toLowerCase();
        
        if (lowerText.match(/(thunder|storm|lightning)/)) return 'Thunder';
        if (lowerText.match(/(wind|breeze|air)/)) return 'Wind';
        if (lowerText.match(/(water|river|ocean|wave)/)) return 'Water';
        if (lowerText.match(/(fire|flame|burn)/)) return 'Fire';
        if (lowerText.match(/(bell|temple|prayer)/)) return 'Bell';
        if (lowerText.match(/(bird|nature|forest)/)) return 'Nature';
        
        return null;
    }

    // Optional URLs for preview sound effects (same keys as determineSoundEffect). Add URLs to enable.
    static SOUND_EFFECT_URLS = {
        Thunder: 'https://assets.mixkit.co/active_storage/sfx/2564-mid-strength-single-thunder.mp3',
        Wind: 'https://assets.mixkit.co/active_storage/sfx/2566-strong-wild-wind-in-a-storm.mp3',
        Water: 'https://assets.mixkit.co/active_storage/sfx/2568-light-rain-ambience.mp3',
        Fire: 'https://assets.mixkit.co/active_storage/sfx/2570-crackling-fireplace.mp3',
        Bell: 'https://assets.mixkit.co/active_storage/sfx/2567-temple-bell.mp3',
        Nature: 'https://assets.mixkit.co/active_storage/sfx/2572-forest-birds-chirping.mp3'
    };

    playSoundEffectForScene(sceneIndex) {
        const effect = this.soundEffects.find(e => e.scene === sceneIndex);
        if (!effect || !effect.type) return;
        const url = StoryAnimator.SOUND_EFFECT_URLS[effect.type];
        if (!url) return;
        try {
            const sfx = new Audio(url);
            sfx.volume = 0.4;
            sfx.play().catch(() => {});
        } catch (e) {}
    }

    async generateAIVoices(scenes) {
        const apiKey = document.getElementById('openaiApiKey').value.trim();
        if (!apiKey) {
            console.warn('OpenAI API key not provided. Skipping AI voice generation.');
            return;
        }

        if (!apiKey.startsWith('sk-')) {
            console.warn('Invalid OpenAI API key format. Skipping AI voice generation.');
            return;
        }

        this.generatedVoices = [];
        const voicePreview = document.getElementById('voicePreview') || this.createVoicePreviewElement();

        // Determine voice model based on selected mythological voice
        const voiceGender = document.querySelector('input[name="mythologicalVoice"]:checked')?.value || 'male';
        // OpenAI TTS voices: alloy, echo, fable, onyx, nova, shimmer (alloy and onyx are more neutral/deep)
        const voiceModel = voiceGender === 'male' ? 'onyx' : 'nova'; // onyx is deeper/male-like, nova is female-like

        console.log(`Generating AI voices for ${scenes.length} scenes using ${voiceModel} voice...`);

        for (let i = 0; i < scenes.length; i++) {
            const scene = scenes[i];
            const text = scene.text.trim();
            
            if (!text) continue;

            try {
                voicePreview.innerHTML = `<p>🎙️ Generating AI voice ${i + 1} of ${scenes.length}...</p>`;
                
                console.log(`Generating voice for scene ${i + 1}: ${text.substring(0, 50)}...`);

                const response = await fetch('https://api.openai.com/v1/audio/speech', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${apiKey}`
                    },
                    body: JSON.stringify({
                        model: 'tts-1', // or 'tts-1-hd' for higher quality (more expensive)
                        input: text,
                        voice: voiceModel,
                        speed: this.voiceRate // Use the voice rate setting
                    })
                });

                if (!response.ok) {
                    const errorData = await response.json().catch(() => ({}));
                    const errorMessage = errorData.error?.message || `HTTP ${response.status}: ${response.statusText}`;
                    console.error(`Failed to generate voice for scene ${i + 1}:`, errorMessage);
                    
                    if (response.status === 401) {
                        throw new Error('Invalid OpenAI API key. Please check your API key.');
                    } else if (response.status === 429) {
                        throw new Error('Rate limit exceeded. Please wait a moment and try again.');
                    } else {
                        throw new Error(`API error: ${errorMessage}`);
                    }
                }

                // Get audio blob
                const audioBlob = await response.blob();
                const audioUrl = URL.createObjectURL(audioBlob);

                // Create audio element for playback
                const audio = new Audio(audioUrl);
                const voiceEntry = {
                    sceneIndex: i,
                    text: text,
                    audioUrl: audioUrl,
                    audioElement: audio,
                    blob: audioBlob,
                    durationSec: null
                };
                this.generatedVoices.push(voiceEntry);

                // Load metadata so we have duration for video sync
                await new Promise((resolve) => {
                    if (audio.readyState >= 1) {
                        voiceEntry.durationSec = audio.duration;
                        resolve();
                    } else {
                        audio.addEventListener('loadedmetadata', () => {
                            voiceEntry.durationSec = audio.duration && !isNaN(audio.duration) ? audio.duration : null;
                            resolve();
                        }, { once: true });
                        audio.addEventListener('error', () => resolve(), { once: true });
                        audio.load();
                    }
                });

                console.log(`Successfully generated voice for scene ${i + 1}`);

                // Delay between requests to avoid rate limiting
                await new Promise(resolve => setTimeout(resolve, 500));
            } catch (error) {
                console.error(`Error generating AI voice for scene ${i + 1}:`, error);
                // Continue with other scenes even if one fails
            }
        }

        if (this.generatedVoices.length > 0) {
            voicePreview.innerHTML = `
                <p>✅ Generated ${this.generatedVoices.length} AI voice narrations!</p>
                <p>Voice: ${voiceModel} (${voiceGender === 'male' ? 'Deep Male' : 'Female'})</p>
                <button id="testAIVoiceBtn" class="btn btn-small" style="margin-top: 10px;">Test First Scene Voice</button>
            `;
            
            // Add test button event listener
            const testBtn = document.getElementById('testAIVoiceBtn');
            if (testBtn) {
                testBtn.onclick = () => {
                    if (this.generatedVoices.length > 0) {
                        const firstVoice = this.generatedVoices[0];
                        firstVoice.audioElement.volume = this.voiceVolume;
                        firstVoice.audioElement.play().catch(e => console.error('Playback error:', e));
                    }
                };
            }
        } else {
            voicePreview.innerHTML = '<p>⚠️ No AI voices were generated. Check console for errors.</p>';
        }
    }

    createVoicePreviewElement() {
        // Create voice preview element if it doesn't exist
        const assetsSection = document.getElementById('assetsSection');
        if (!assetsSection) return null;

        // Check if voice preview already exists
        let voicePreview = document.getElementById('voicePreview');
        if (!voicePreview) {
            // Add voice tab if it doesn't exist
            const tabsContainer = document.querySelector('.assets-tabs');
            if (tabsContainer && !document.querySelector('[data-tab="voice"]')) {
                const voiceTab = document.createElement('button');
                voiceTab.className = 'tab-btn';
                voiceTab.dataset.tab = 'voice';
                voiceTab.textContent = 'Voice';
                tabsContainer.appendChild(voiceTab);
            }

            // Add voice tab content
            const tabContents = document.querySelector('.tab-content')?.parentElement;
            if (tabContents && !document.getElementById('voiceTab')) {
                const voiceTabContent = document.createElement('div');
                voiceTabContent.className = 'tab-content';
                voiceTabContent.id = 'voiceTab';
                voiceTabContent.innerHTML = '<div class="voice-preview" id="voicePreview"><p>AI voice will be generated here</p></div>';
                tabContents.appendChild(voiceTabContent);
            }

            voicePreview = document.getElementById('voicePreview');
        }

        return voicePreview;
    }

    createAnimationWithIntelligentPanning(sentenceItems) {
        if (this.images.length === 0) {
            alert('No images generated. Please try again.');
            return;
        }

        const segments = [];
        const numImages = this.images.length;

        (sentenceItems || []).forEach((scene, index) => {
            const cameraMovement = this.determineCameraMovement(scene, index, sentenceItems.length);

            let durationSec;
            const voice = this.useAIVoice && this.generatedVoices[index] ? this.generatedVoices[index] : null;
            if (voice && (voice.durationSec != null && voice.durationSec > 0)) {
                durationSec = voice.durationSec;
            } else {
                durationSec = this.calculateDuration(scene.text);
                durationSec = Math.max(durationSec, Math.min(2, this.panDuration));
            }

            const fullText = (scene.text || '').replace(/\s+/g, ' ').trim();
            const imageIndex = Math.min(index, numImages - 1);

            segments.push({
                text: fullText,
                imageIndex,
                cameraMovement,
                duration: durationSec,
                mood: scene.mood,
                sceneNumber: scene.sceneNumber !== undefined ? scene.sceneNumber : index + 1,
                sceneIndex: index
            });
        });

        // Generate animation frames
        this.animationFrames = [];
        let totalTime = 0;
        
        segments.forEach((segment) => {
            const image = this.images[segment.imageIndex];
            if (!image) {
                console.error(`No image found for segment ${segment.sceneNumber} at index ${segment.imageIndex}`);
                return;
            }

            // Warn if using placeholder
            if (image.isPlaceholder) {
                console.warn(`Using placeholder image for scene ${segment.sceneNumber}. Real image failed to load.`);
            } else {
                console.log(`Using real image for scene ${segment.sceneNumber}: ${image.name}`);
            }

            const startTime = totalTime;
            const duration = (typeof segment.duration === 'number' ? segment.duration : this.panDuration) * 1000;
            totalTime += duration;

            this.animationFrames.push({
                image: image.element,
                text: segment.text,
                cameraMovement: segment.cameraMovement,
                startTime: startTime,
                duration: duration,
                endTime: totalTime,
                mood: segment.mood,
                isPlaceholder: image.isPlaceholder || false,
                sceneIndex: segment.sceneIndex // Store scene index for AI voice lookup
            });
        });

        // 3 second buffer at end after audio/video finishes
        const bufferMs = 3000;
        if (this.animationFrames.length > 0) {
            const lastFrame = this.animationFrames[this.animationFrames.length - 1];
            lastFrame.duration += bufferMs;
            lastFrame.endTime += bufferMs;
            totalTime += bufferMs;
        }

        const totalSeconds = Math.floor(totalTime / 1000);
        document.getElementById('totalTime').textContent =
            `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;

        document.getElementById('playBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = false;
        document.getElementById('stopBtn').disabled = false;
        document.getElementById('exportBtn').disabled = false;

        this.draw();
    }

    determineCameraMovement(scene, index, totalScenes) {
        const text = scene.text.toLowerCase();
        
        // Analyze text for camera movement cues
        const zoomInCues = ['close', 'near', 'focused', 'detailed', 'examined', 'looked', 'stared', 'gazed', 'face', 'eyes', 'hand', 'lift', 'hold', 'protect', 'embrace'];
        const zoomOutCues = ['wide', 'far', 'distant', 'overview', 'landscape', 'panorama', 'vista', 'view', 'scene', 'setting'];
        const leftCues = ['left', 'west', 'departed', 'went', 'moved away', 'left side', 'descend', 'down', 'exit'];
        const rightCues = ['right', 'east', 'approached', 'came', 'arrived', 'right side', 'ascend', 'up', 'enter', 'entered'];
        const staticCues = ['stood', 'remained', 'stayed', 'still', 'waited', 'rested'];
        const dramaticCues = ['storm', 'rain', 'thunder', 'lightning', 'battle', 'fight', 'war', 'epic', 'dramatic'];
        
        // Check for zoom cues first (most specific)
        for (const cue of zoomInCues) {
            if (text.includes(cue)) {
                return { type: 'zoom-in', intensity: 1.3 }; // Zoom in 30%
            }
        }
        
        for (const cue of zoomOutCues) {
            if (text.includes(cue)) {
                return { type: 'zoom-out', intensity: 0.8 }; // Zoom out 20%
            }
        }
        
        // Check for dramatic scenes - use slow zoom
        for (const cue of dramaticCues) {
            if (text.includes(cue)) {
                return { type: 'slow-zoom-in', intensity: 1.2 }; // Slow dramatic zoom
            }
        }
        
        // Check for static scenes
        for (const cue of staticCues) {
            if (text.includes(cue)) {
                return { type: 'static', intensity: 1.0 }; // No movement
            }
        }
        
        // Check for action-based panning
        if (text.includes('lift') || text.includes('hold') || text.includes('carry') || text.includes('raise')) {
            return { type: 'pan-right', intensity: 1.0 };
        }
        
        if (text.includes('descend') || text.includes('bow') || text.includes('kneel') || text.includes('lower')) {
            return { type: 'pan-left', intensity: 1.0 };
        }
        
        // Check for explicit directional words
        for (const cue of leftCues) {
            if (text.includes(cue)) {
                return { type: 'pan-left', intensity: 1.0 };
            }
        }
        
        for (const cue of rightCues) {
            if (text.includes(cue)) {
                return { type: 'pan-right', intensity: 1.0 };
            }
        }
        
        // Pattern-based determination for variety
        // Mix zoom, pan, and static movements
        const movementPattern = index % 6;
        switch (movementPattern) {
            case 0:
                return { type: 'slow-zoom-in', intensity: 1.15 }; // Subtle zoom in
            case 1:
                return { type: 'pan-right', intensity: 1.0 };
            case 2:
                return { type: 'pan-left', intensity: 1.0 };
            case 3:
                return { type: 'zoom-in', intensity: 1.2 }; // Medium zoom
            case 4:
                return { type: 'static', intensity: 1.0 }; // Hold still
            default:
                return { type: 'pan-right', intensity: 1.0 };
        }
    }

    // Calculate duration based on text length (for dialogue sync)
    calculateDuration(text) {
        // Average speaking speed: ~150 words per minute = 2.5 words per second
        // Add buffer for pauses and natural speech rhythm
        const words = text.split(/\s+/).length;
        const baseDuration = words / 2.5;

        // Minimum 2s so short sentences don't flash; high max so long sentences get full read time
        const minDuration = 2;
        const maxDuration = 45;

        const duration = Math.max(minDuration, Math.min(maxDuration, baseDuration * 1.25));
        return duration;
    }

    // Easing functions for smooth camera movements
    easeInOutQuad(t) {
        return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    }

    easeOutCubic(t) {
        return 1 - Math.pow(1 - t, 3);
    }

    easeInOutCubic(t) {
        return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    parseScript() {
        // This is now used only for preview/analysis
        const script = document.getElementById('scriptInput').value;
        return this.analyzeScript(script);
    }

    getCurrentFrame(time) {
        return this.animationFrames.find(frame => 
            time >= frame.startTime && time < frame.endTime
        );
    }

    draw() {
        if (this.animationFrames.length === 0) {
            // Draw placeholder
            this.ctx.fillStyle = '#000';
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.fillStyle = '#666';
            this.ctx.font = '24px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Upload images and enter script to begin', 
                this.canvas.width / 2, this.canvas.height / 2);
            return;
        }

        const currentTime = this.isPlaying ? 
            (performance.now() - this.startTime) * this.animationSpeed + this.pausedTime : 
            this.pausedTime;

        const frame = this.getCurrentFrame(currentTime);
        
        if (!frame) {
            // Animation finished
            this.stop();
            return;
        }

        // Start narration for new frame - serialize so each sentence plays after the previous finishes
        const frameIndex = this.animationFrames.indexOf(frame);
        if (this.isPlaying && frameIndex !== this.currentNarratedFrameIndex && frame.text) {
            // Claim this frame immediately so we don't queue duplicate narration (which caused robotic double-playback)
            this.currentNarratedFrameIndex = frameIndex;
            const textToSpeak = frame.text;
            const sceneIndex = frame.sceneIndex !== undefined ? frame.sceneIndex : frameIndex;

            const waitForPreviousAudio = async () => {
                if (this.currentUtterance && this.currentUtterance instanceof HTMLAudioElement) {
                    if (!this.currentUtterance.paused) {
                        await new Promise((resolve) => {
                            const onEnded = () => {
                                this.currentUtterance.removeEventListener('ended', onEnded);
                                resolve();
                            };
                            this.currentUtterance.addEventListener('ended', onEnded);
                            setTimeout(() => {
                                this.currentUtterance.removeEventListener('ended', onEnded);
                                resolve();
                            }, 30000);
                        });
                    }
                }
                await new Promise(resolve => setTimeout(resolve, 100));
            };

            // Chain narration: next sentence only starts after previous has finished (fixes every-other muted)
            this.narrationPromise = (this.narrationPromise || Promise.resolve())
                .then(() => waitForPreviousAudio())
                .then(() => {
                    this.synthesis.cancel();
                    return this.speakText(textToSpeak, true, sceneIndex);
                });
        }

        // Play sound effect for this scene when we first enter the frame (preview only)
        const sceneIndexForSfx = frame.sceneIndex !== undefined ? frame.sceneIndex : frameIndex;
        if (this.isPlaying && frameIndex !== this.lastSoundEffectFrameIndex && this.soundEffects.length > 0) {
            this.lastSoundEffectFrameIndex = frameIndex;
            this.playSoundEffectForScene(sceneIndexForSfx);
        }

        const frameProgress = Math.min(1, Math.max(0, (currentTime - frame.startTime) / frame.duration));
        const image = frame.image;
        const movement = frame.cameraMovement || { type: 'static', intensity: 1.0 };

        // Clear canvas
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Calculate image dimensions and camera movement
        const imageAspect = image.width / image.height;
        const canvasAspect = this.canvas.width / this.canvas.height;

        let drawWidth, drawHeight, offsetX = 0, offsetY = 0;
        let zoomFactor = 1.0;

        // Apply easing to frame progress for smooth movement
        let easedProgress = frameProgress;
        if (movement.type.includes('zoom')) {
            easedProgress = this.easeInOutCubic(frameProgress); // Smooth zoom
        } else if (movement.type.includes('pan')) {
            easedProgress = this.easeInOutQuad(frameProgress); // Smooth pan
        } else {
            easedProgress = this.easeOutCubic(frameProgress); // Smooth static transitions
        }

        // Calculate zoom factor
        if (movement.type === 'zoom-in' || movement.type === 'slow-zoom-in') {
            // Zoom in: start at base scale, end at zoomed scale
            const startZoom = 1.0;
            const endZoom = movement.intensity;
            zoomFactor = startZoom + (endZoom - startZoom) * easedProgress;
        } else if (movement.type === 'zoom-out') {
            // Zoom out: start zoomed, end at base scale
            const startZoom = movement.intensity;
            const endZoom = 1.0;
            zoomFactor = startZoom + (endZoom - startZoom) * easedProgress;
        } else {
            zoomFactor = 1.0;
        }

        // Calculate base dimensions (centered, fitting canvas)
        let baseWidth, baseHeight;
        if (imageAspect > canvasAspect) {
            // Image is wider - fit to height
            baseHeight = this.canvas.height;
            baseWidth = image.width * (baseHeight / image.height);
        } else {
            // Image is taller - fit to width
            baseWidth = this.canvas.width;
            baseHeight = image.height * (baseWidth / image.width);
        }

        // Apply zoom
        drawWidth = baseWidth * zoomFactor;
        drawHeight = baseHeight * zoomFactor;

        // Calculate panning offsets
        if (movement.type === 'pan-left' || movement.type === 'pan-right') {
            // For panning, we need the image to be larger than canvas
            // Scale up to enable panning
            const panScale = Math.max(1.2, zoomFactor); // At least 20% larger for panning
            drawWidth = baseWidth * panScale;
            drawHeight = baseHeight * panScale;
            
            const maxOffsetX = drawWidth - this.canvas.width;
            const maxOffsetY = drawHeight - this.canvas.height;
            
            if (movement.type === 'pan-left') {
                // Start from right, pan to left
                offsetX = -maxOffsetX * easedProgress;
            } else if (movement.type === 'pan-right') {
                // Start from left, pan to right
                offsetX = -maxOffsetX * (1 - easedProgress);
            }
            
            // Center vertically
            offsetY = -maxOffsetY / 2;
        } else if (movement.type === 'zoom-in' || movement.type === 'zoom-out' || movement.type === 'slow-zoom-in') {
            // For zoom, center the image
            offsetX = -(drawWidth - this.canvas.width) / 2;
            offsetY = -(drawHeight - this.canvas.height) / 2;
        } else {
            // Static: center the image
            offsetX = -(drawWidth - this.canvas.width) / 2;
            offsetY = -(drawHeight - this.canvas.height) / 2;
        }

        // Draw image with error handling for CORS issues
        try {
            // Check if image is loaded and has valid dimensions
            if (!image || image.width === 0 || image.height === 0) {
                console.error('Invalid image dimensions:', image);
                // Draw error message
                this.ctx.fillStyle = '#ff0000';
                this.ctx.font = 'bold 24px Arial';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('Image failed to load', this.canvas.width / 2, this.canvas.height / 2);
                return;
            }
            this.ctx.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
        } catch (error) {
            console.error('Error drawing image (possibly CORS issue):', error);
            // Draw error message instead of crashing
            this.ctx.fillStyle = '#ff0000';
            this.ctx.font = 'bold 24px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('Cannot draw image (CORS restriction)', this.canvas.width / 2, this.canvas.height / 2);
            // If this is a CORS error, the image might need to be loaded differently
            if (error.message && error.message.includes('tainted')) {
                console.error('Canvas is tainted - image needs CORS headers or proxy');
            }
        }

        // Draw text overlay
        if (frame.text) {
            this.ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
            this.ctx.fillRect(0, this.canvas.height - 100, this.canvas.width, 100);
            
            this.ctx.fillStyle = '#fff';
            this.ctx.font = 'bold 18px Arial';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            
            // Word wrap text
            const words = frame.text.split(' ');
            const lines = [];
            let currentLine = '';
            const maxWidth = this.canvas.width - 40;
            
            words.forEach(word => {
                const testLine = currentLine + (currentLine ? ' ' : '') + word;
                const metrics = this.ctx.measureText(testLine);
                if (metrics.width > maxWidth && currentLine) {
                    lines.push(currentLine);
                    currentLine = word;
                } else {
                    currentLine = testLine;
                }
            });
            if (currentLine) lines.push(currentLine);

            lines.forEach((line, index) => {
                this.ctx.fillText(line, this.canvas.width / 2, 
                    this.canvas.height - 80 + (index * 25));
            });
        }

        // Update timeline
        const progress = (currentTime / (this.animationFrames[this.animationFrames.length - 1].endTime)) * 100;
        document.getElementById('timelineProgress').style.width = `${progress}%`;

        // Update time display
        const currentSeconds = Math.floor(currentTime / 1000);
        document.getElementById('currentTime').textContent = 
            `${Math.floor(currentSeconds / 60)}:${String(currentSeconds % 60).padStart(2, '0')}`;
    }

    play() {
        if (this.animationFrames.length === 0) {
            alert('Please generate animation first!');
            return;
        }

        if (this.isPaused) {
            this.startTime = performance.now();
            this.isPaused = false;
            // Resume narration if it was paused
            if (this.synthesis.paused) {
                this.synthesis.resume();
            }
        } else {
            this.startTime = performance.now();
            this.pausedTime = 0;
            this.currentNarratedFrameIndex = -1;
            this.lastSoundEffectFrameIndex = -1;
            this.narrationPromise = null;
        }

        this.isPlaying = true;
        document.getElementById('playBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = false;
        document.getElementById('playButton').style.display = 'none';

        // Play background music
        if (this.backgroundMusic) {
            const music = new Audio(this.backgroundMusic);
            music.loop = true;
            music.volume = this.musicVolume || 0.5;
            music.play();
            this.currentMusic = music;
        }

        // Start animation loop
        const animate = () => {
            if (!this.isPlaying || this.isPaused) return;
            
            this.draw();
            
            const currentTime = (performance.now() - this.startTime) * this.animationSpeed + this.pausedTime;
            const lastFrame = this.animationFrames[this.animationFrames.length - 1];
            
            if (currentTime < lastFrame.endTime) {
                this.animationId = requestAnimationFrame(animate);
            } else {
                this.stop();
            }
        };

        animate();
    }

    pause() {
        if (this.isPlaying && !this.isPaused) {
            this.pausedTime += (performance.now() - this.startTime) * this.animationSpeed;
            this.isPaused = true;
            this.isPlaying = false;
            document.getElementById('playBtn').disabled = false;
            document.getElementById('pauseBtn').disabled = true;
            
            if (this.currentMusic) {
                this.currentMusic.pause();
            }
            
            // Pause narration (browser TTS)
            if (this.synthesis.speaking) {
                this.synthesis.pause();
            }
            
            // Pause AI voice if playing
            if (this.currentUtterance && this.currentUtterance instanceof HTMLAudioElement) {
                this.currentUtterance.pause();
            }
            
            // Also pause any other AI voices that might be playing
            this.generatedVoices.forEach(v => {
                if (v.audioElement && !v.audioElement.paused) {
                    v.audioElement.pause();
                }
            });
        }
    }

    stop() {
        this.isPlaying = false;
        this.isPaused = false;
        this.pausedTime = 0;
        this.startTime = 0;
        this.currentNarratedFrameIndex = -1;
        this.lastSoundEffectFrameIndex = -1;
        this.narrationPromise = null;

        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }

        document.getElementById('playBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;
        document.getElementById('playButton').style.display = 'flex';

        if (this.currentMusic) {
            this.currentMusic.pause();
            this.currentMusic.currentTime = 0;
            this.currentMusic = null;
        }

        // Stop narration (browser TTS)
        this.synthesis.cancel();
        
        // Stop AI voice if playing
        if (this.currentUtterance && this.currentUtterance instanceof HTMLAudioElement) {
            this.currentUtterance.pause();
            this.currentUtterance.currentTime = 0;
            this.currentUtterance = null;
        }
        
        // Stop all AI voices
        this.generatedVoices.forEach(v => {
            if (v.audioElement) {
                v.audioElement.pause();
                v.audioElement.currentTime = 0;
            }
        });

        this.draw();
    }

    seekTo(percentage) {
        if (this.animationFrames.length === 0) return;
        
        const lastFrame = this.animationFrames[this.animationFrames.length - 1];
        const targetTime = lastFrame.endTime * percentage;
        
        this.pausedTime = targetTime;
        this.currentNarratedFrameIndex = -1;
        this.lastSoundEffectFrameIndex = -1;
        this.narrationPromise = null;

        // Stop any ongoing narration when seeking
        if (this.synthesis.speaking) {
            this.synthesis.cancel();
        }
        
        this.draw();
    }

    async startVideoExport() {
        if (this.animationFrames.length === 0) {
            alert('Please generate animation first!');
            return;
        }

        if (this.isExporting) {
            alert('Export already in progress!');
            return;
        }

        const quality = document.querySelector('input[name="exportQuality"]:checked').value;
        const format = document.querySelector('input[name="exportFormat"]:checked').value;
        const exportType = document.querySelector('input[name="exportType"]:checked')?.value || 'video';
        const exportVideo = exportType === 'video' || exportType === 'both';
        const exportAudio = exportType === 'audio' || exportType === 'both';

        const resolution = this.getResolutionForQuality(quality);

        // Show progress
        document.getElementById('exportProgress').style.display = 'block';
        document.getElementById('startExportBtn').disabled = true;
        document.getElementById('cancelExportBtn').style.display = 'inline-block';
        this.isExporting = true;

        try {
            if (exportVideo && exportAudio) {
                // Both: one video file with full audio embedded (same as preview)
                await this.recordVideo(resolution, format, true, true);
            } else if (exportVideo) {
                await this.recordVideo(resolution, format, true, false);
            } else if (exportAudio) {
                await this.recordAudio(true);
            }
        } catch (error) {
            console.error('Export error:', error);
            alert('Export failed: ' + error.message);
            this.cancelExport();
        }
    }

    getResolutionForQuality(quality) {
        switch(quality) {
            case '1080p': return { width: 1920, height: 1080 };
            case '720p': return { width: 1280, height: 720 };
            case '480p': return { width: 854, height: 480 };
            default: return { width: 1920, height: 1080 };
        }
    }

    /** Use configured music volume (from slider) for export, same as preview. */
    getMusicVolumeForExport() {
        const el = document.getElementById('musicVolume');
        const fromSlider = el ? parseFloat(el.value) : NaN;
        if (!isNaN(fromSlider) && fromSlider >= 0 && fromSlider <= 1) return fromSlider;
        return this.musicVolume != null ? this.musicVolume : 0.5;
    }

    async recordVideo(resolution, format = 'webm', shouldExport = true, embedFullAudio = false) {
        if (!shouldExport) return Promise.resolve();

        return new Promise((resolve, reject) => {
            const originalWidth = this.canvas.width;
            const originalHeight = this.canvas.height;

            this.canvas.width = resolution.width;
            this.canvas.height = resolution.height;

            const lastFrame = this.animationFrames[this.animationFrames.length - 1];
            const totalDuration = lastFrame.endTime;
            const fps = 60;
            let recordStartTime = 0;
            let audioElement = null;
            let audioContext = null;
            const voiceSources = [];

            const stream = this.canvas.captureStream(fps);

            // When embedFullAudio (Both): add full mix (music + narration) so video = preview. Otherwise video-only: add only background music if present.
            const needFullAudio = embedFullAudio;
            try {
                audioContext = new (window.AudioContext || window.webkitAudioContext)();
                const destination = audioContext.createMediaStreamDestination();

                if (this.backgroundMusic) {
                    audioElement = new Audio(this.backgroundMusic);
                    audioElement.loop = true;
                    const musicVol = this.getMusicVolumeForExport();
                    audioElement.volume = musicVol;
                    const musicSource = audioContext.createMediaElementSource(audioElement);
                    musicSource.connect(destination);
                    musicSource.connect(audioContext.destination);
                }

                if (needFullAudio && this.useAIVoice && this.generatedVoices.length > 0) {
                    const sortedFrames = this.animationFrames
                        .filter(f => f.sceneIndex !== undefined)
                        .sort((a, b) => a.sceneIndex - b.sceneIndex);
                    (async () => {
                        let cumulativeStartTime = 0;
                        for (const frame of sortedFrames) {
                            const voice = this.generatedVoices.find(v => v.sceneIndex === frame.sceneIndex);
                            if (voice && voice.audioElement) {
                                const voiceAudio = voice.audioElement.cloneNode();
                                voiceAudio.volume = this.voiceVolume != null ? this.voiceVolume : 0.8;
                                await new Promise((r) => {
                                    if (voiceAudio.readyState >= 1) r();
                                    else {
                                        voiceAudio.addEventListener('loadedmetadata', r, { once: true });
                                        voiceAudio.addEventListener('error', r, { once: true });
                                        voiceAudio.load();
                                    }
                                });
                                const audioDuration = (voiceAudio.duration && !isNaN(voiceAudio.duration)) ? voiceAudio.duration * 1000 : 3000;
                                voiceAudio.pause();
                                voiceAudio.currentTime = 0;
                                const voiceSource = audioContext.createMediaElementSource(voiceAudio);
                                voiceSource.connect(destination);
                                voiceSources.push({ element: voiceAudio, startTime: cumulativeStartTime });
                                setTimeout(() => {
                                    if (this.isExporting && voiceAudio.paused) {
                                        voiceSources.forEach(({ element: prev, startTime: prevStart }) => {
                                            if (prev !== voiceAudio && !prev.paused && prevStart < cumulativeStartTime) {
                                                prev.pause();
                                                prev.currentTime = 0;
                                            }
                                        });
                                        voiceAudio.currentTime = 0;
                                        voiceAudio.play().catch(() => {});
                                    }
                                }, cumulativeStartTime);
                                cumulativeStartTime += audioDuration;
                            }
                        }
                    })().catch(e => console.warn('Voice scheduling for video:', e));
                }

                destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
            } catch (e) {
                console.warn('Could not add audio to recording:', e);
            }

            // Determine MIME type based on format
            let options = {};
            if (format === 'mp4') {
                // Try MP4 codecs
                const mp4Options = [
                    'video/mp4;codecs=avc1.42E01E',
                    'video/mp4;codecs=avc1.42801E',
                    'video/mp4'
                ];
                
                for (const mimeType of mp4Options) {
                    if (MediaRecorder.isTypeSupported(mimeType)) {
                        options.mimeType = mimeType;
                        break;
                    }
                }
                
                // If MP4 not supported, fallback to WebM
                if (!options.mimeType) {
                    console.warn('MP4 not supported, using WebM instead');
                    format = 'webm';
                }
            }
            
            // Default to WebM if MP4 not available or format is webm
            if (!options.mimeType || format === 'webm') {
                options.mimeType = 'video/webm;codecs=vp9';
                options.videoBitsPerSecond = 5000000; // 5 Mbps for good quality
                
                // Fallback to vp8 if vp9 not supported
                if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                    options.mimeType = 'video/webm;codecs=vp8';
                }
                
                // Fallback to basic webm
                if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                    options.mimeType = 'video/webm';
                }
            } else {
                options.videoBitsPerSecond = 5000000; // 5 Mbps for good quality
            }

            this.mediaRecorder = new MediaRecorder(stream, options);
            this.recordedChunks = [];

            this.mediaRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = async () => {
                // Restore original canvas size
                this.canvas.width = originalWidth;
                this.canvas.height = originalHeight;
                this.draw();

                const mimeType = options.mimeType || 'video/webm';
                const fileExtension = format === 'mp4' && mimeType.includes('mp4') ? 'mp4' : 'webm';
                const blob = new Blob(this.recordedChunks, { type: mimeType });
                
                // Convert to MP4 if requested and currently WebM
                let finalBlob = blob;
                if (format === 'mp4' && fileExtension === 'webm') {
                    try {
                        // Try to convert WebM to MP4 using FFmpeg.wasm if available
                        finalBlob = await this.convertWebMToMP4(blob);
                    } catch (conversionError) {
                        console.warn('MP4 conversion failed, providing WebM:', conversionError);
                        // Keep WebM if conversion fails
                    }
                }
                
                const url = URL.createObjectURL(finalBlob);
                const actualFormat = finalBlob.type.includes('mp4') ? 'mp4' : 'webm';
                
                // Create download link
                const downloadVideoLink = document.getElementById('downloadVideoLink');
                downloadVideoLink.href = url;
                downloadVideoLink.download = `mythological-story-video-${Date.now()}.${actualFormat}`;
                downloadVideoLink.style.display = 'inline-block';
                downloadVideoLink.textContent = `📥 Download Video (${actualFormat.toUpperCase()})`;
                document.getElementById('downloadLinks').style.display = 'flex';

                const exportType = document.querySelector('input[name="exportType"]:checked')?.value || 'video';
                if (exportType === 'video' || exportType === 'both') {
                    document.getElementById('progressText').textContent = exportType === 'both'
                        ? `✅ Video (with audio) export complete! Same as preview. Click download to save.`
                        : `✅ Video export complete! Click download to save your ${actualFormat.toUpperCase()} video.`;
                    document.getElementById('progressFill').style.width = '100%';
                    document.getElementById('startExportBtn').disabled = false;
                    document.getElementById('cancelExportBtn').style.display = 'none';
                    this.isExporting = false;
                    if (exportType === 'both') {
                        document.getElementById('downloadAudioLink').style.display = 'none';
                    }
                }

                voiceSources.forEach(({ element }) => {
                    if (element && element.pause) {
                        element.pause();
                        element.currentTime = 0;
                    }
                });
                if (audioElement) {
                    audioElement.pause();
                    audioElement.currentTime = 0;
                    audioElement = null;
                }
                if (audioContext) {
                    audioContext.close();
                    audioContext = null;
                }

                resolve();
            };

            this.mediaRecorder.onerror = (event) => {
                reject(new Error('Recording error: ' + (event.error || 'Unknown error')));
            };

            // Start recording
            this.mediaRecorder.start();

            // Start audio playback if available
            if (audioElement) {
                audioElement.play().catch(e => {
                    console.warn('Could not play audio during recording:', e);
                });
            }

            // Same logic as preview: real-time drive, draw() at each frame (export = what you see)
            const recordFrame = () => {
                if (!this.isExporting) {
                    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                        this.mediaRecorder.stop();
                    }
                    return;
                }

                const currentTime = Date.now() - recordStartTime;

                const progress = Math.min((currentTime / totalDuration) * 100, 100);
                const exportType = document.querySelector('input[name="exportType"]:checked')?.value || 'video';
                let progressText = 'Recording ';
                if (exportType === 'both') progressText += 'video and audio';
                else if (exportType === 'video') progressText += 'video';
                else progressText += 'audio';
                document.getElementById('progressFill').style.width = `${progress}%`;
                document.getElementById('progressText').textContent =
                    `${progressText}... ${Math.round(progress)}% (${Math.round(currentTime / 1000)}s / ${Math.round(totalDuration / 1000)}s)`;

                this.pausedTime = currentTime;
                this.currentNarratedFrameIndex = -1;
                this.draw();

                if (currentTime < totalDuration) {
                    requestAnimationFrame(recordFrame);
                } else {
                    setTimeout(() => {
                        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                            this.mediaRecorder.stop();
                        }
                    }, 300);
                }
            };

            this.pausedTime = 0;
            this.currentNarratedFrameIndex = -1;
            this.isPlaying = false;
            this.isPaused = false;

            setTimeout(() => {
                recordStartTime = Date.now();
                recordFrame();
            }, 100);
        });
    }

    async recordAudio(shouldExport = true) {
        if (!shouldExport) return Promise.resolve();
        
        return new Promise((resolve, reject) => {
            const lastFrame = this.animationFrames[this.animationFrames.length - 1];
            const totalDuration = lastFrame.endTime;
            
            console.log(`Starting audio recording for ${totalDuration}ms (${totalDuration / 1000}s)`);
            
            // Create audio context for recording
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const mediaStreamDestination = audioContext.createMediaStreamDestination();
            
            // Collect all audio sources
            const audioSources = [];
            let currentTime = 0;
            const fps = 30;
            const frameTime = 1000 / fps;
            
            // Add background music if available (use same volume as preview/config)
            if (this.backgroundMusic) {
                const musicElement = new Audio(this.backgroundMusic);
                musicElement.loop = true;
                musicElement.volume = this.getMusicVolumeForExport();
                const musicSource = audioContext.createMediaElementSource(musicElement);
                musicSource.connect(mediaStreamDestination);
                audioSources.push({ element: musicElement, source: musicSource });
            }
            
            // Setup audio recorder
            const audioOptions = {
                mimeType: 'audio/webm;codecs=opus'
            };
            
            // Try MP3/MP4 audio formats
            if (MediaRecorder.isTypeSupported('audio/mp4')) {
                audioOptions.mimeType = 'audio/mp4';
            } else if (MediaRecorder.isTypeSupported('audio/mpeg')) {
                audioOptions.mimeType = 'audio/mpeg';
            }
            
            this.audioRecorder = new MediaRecorder(mediaStreamDestination.stream, audioOptions);
            this.recordedAudioChunks = [];
            
            // Request data periodically to ensure continuous recording
            const dataInterval = 1000; // Request data every second
            let dataIntervalId;
            
            this.audioRecorder.ondataavailable = (event) => {
                if (event.data.size > 0) {
                    this.recordedAudioChunks.push(event.data);
                    console.log(`Audio chunk received: ${event.data.size} bytes`);
                }
            };
            
            // Set up periodic data requests (will be started after recorder starts)
            
            this.audioRecorder.onstop = async () => {
                clearInterval(dataIntervalId);
                console.log(`Audio recording stopped. Total chunks: ${this.recordedAudioChunks.length}, Total size: ${this.recordedAudioChunks.reduce((sum, chunk) => sum + chunk.size, 0)} bytes`);
                
                const mimeType = audioOptions.mimeType;
                const fileExtension = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('mpeg') ? 'mp3' : 'webm';
                
                let audioBlob = new Blob(this.recordedAudioChunks, { type: mimeType });
                console.log(`Final audio blob size: ${audioBlob.size} bytes, expected duration: ${totalDuration / 1000}s`);
                
                // Convert to MP3 if requested (WebM audio)
                if (fileExtension === 'webm') {
                    const format = document.querySelector('input[name="exportFormat"]:checked').value;
                    if (format === 'mp4') {
                        try {
                            // Try to convert WebM audio to MP3
                            audioBlob = await this.convertWebMAudioToMP3(audioBlob);
                        } catch (conversionError) {
                            console.warn('Audio conversion failed, providing WebM:', conversionError);
                        }
                    }
                }
                
                const audioUrl = URL.createObjectURL(audioBlob);
                const actualFormat = audioBlob.type.includes('mp3') ? 'mp3' : audioBlob.type.includes('mp4') || audioBlob.type.includes('m4a') ? 'm4a' : 'webm';
                
                // Create download link
                const downloadAudioLink = document.getElementById('downloadAudioLink');
                downloadAudioLink.href = audioUrl;
                downloadAudioLink.download = `mythological-story-audio-${Date.now()}.${actualFormat}`;
                downloadAudioLink.style.display = 'inline-block';
                downloadAudioLink.textContent = `🎵 Download Audio (${actualFormat.toUpperCase()})`;
                document.getElementById('downloadLinks').style.display = 'flex';
                
                // Update progress if this is the only export
                const exportType = document.querySelector('input[name="exportType"]:checked')?.value || 'video';
                if (exportType === 'audio') {
                    document.getElementById('progressText').textContent = `✅ Audio export complete! Click download to save your ${actualFormat.toUpperCase()} audio.`;
                    document.getElementById('progressFill').style.width = '100%';
                    document.getElementById('startExportBtn').disabled = false;
                    document.getElementById('cancelExportBtn').style.display = 'none';
                    this.isExporting = false;
                } else {
                    document.getElementById('progressText').textContent = '✅ Export complete! Download video and audio separately.';
                    document.getElementById('progressFill').style.width = '100%';
                    document.getElementById('startExportBtn').disabled = false;
                    document.getElementById('cancelExportBtn').style.display = 'none';
                    this.isExporting = false;
                }
                
                // Cleanup
                audioSources.forEach(({ element }) => {
                    if (element && element.pause) {
                        element.pause();
                        element.currentTime = 0;
                    }
                });
                audioContext.close();
                
                resolve();
            };
            
            this.audioRecorder.onerror = (event) => {
                reject(new Error('Audio recording error: ' + (event.error || 'Unknown error')));
            };
            
            // Start recording with timeslice for periodic data requests
            this.audioRecorder.start(1000); // Request data every second
            
            // Set up periodic data requests
            dataIntervalId = setInterval(() => {
                if (this.audioRecorder && this.audioRecorder.state === 'recording') {
                    this.audioRecorder.requestData();
                }
            }, dataInterval);
            
            // Play background music immediately
            audioSources.forEach(({ element }) => {
                element.play().catch(e => console.warn('Could not play music:', e));
            });
            
            // Add AI voices to audio mix - play them sequentially to avoid overlap
            const voiceSources = [];
            if (this.useAIVoice && this.generatedVoices.length > 0) {
                // Sort frames by sceneIndex to ensure correct order
                const sortedFrames = this.animationFrames
                    .filter(frame => frame.sceneIndex !== undefined)
                    .sort((a, b) => a.sceneIndex - b.sceneIndex);
                
                // Load all audio metadata first, then schedule sequentially
                (async () => {
                    let cumulativeStartTime = 0;
                    
                    for (const frame of sortedFrames) {
                        const voice = this.generatedVoices.find(v => v.sceneIndex === frame.sceneIndex);
                        if (voice && voice.audioElement) {
                            // Create a new audio element for this voice
                            const voiceAudio = voice.audioElement.cloneNode();
                            voiceAudio.volume = this.voiceVolume || 0.8;
                            
                            // Wait for audio metadata to load to get duration
                            await new Promise((resolve) => {
                                if (voiceAudio.readyState >= 1) {
                                    resolve();
                                } else {
                                    voiceAudio.addEventListener('loadedmetadata', () => resolve(), { once: true });
                                    voiceAudio.addEventListener('error', () => resolve(), { once: true }); // Resolve even on error
                                    voiceAudio.load();
                                }
                            });
                            
                            const audioDuration = voiceAudio.duration && !isNaN(voiceAudio.duration) 
                                ? voiceAudio.duration * 1000 // Convert to milliseconds
                                : 3000; // Fallback duration if metadata not available
                            
                            // Ensure audio doesn't auto-play
                            voiceAudio.pause();
                            voiceAudio.currentTime = 0;
                            
                            // Connect to destination
                            const voiceSource = audioContext.createMediaElementSource(voiceAudio);
                            voiceSource.connect(mediaStreamDestination);
                            
                            voiceSources.push({ 
                                element: voiceAudio, 
                                startTime: cumulativeStartTime,
                                duration: audioDuration
                            });
                            
                            console.log(`Scheduling voice for scene ${frame.sceneIndex} at ${cumulativeStartTime}ms, duration: ${audioDuration}ms`);
                            
                            // Schedule this voice to start after previous ones finish
                            setTimeout(() => {
                                if (this.isExporting && voiceAudio.paused) {
                                    // Stop any previous voices that might still be playing
                                    voiceSources.forEach(({ element: prevAudio, startTime: prevStart }) => {
                                        if (prevAudio !== voiceAudio && !prevAudio.paused && prevStart < cumulativeStartTime) {
                                            prevAudio.pause();
                                            prevAudio.currentTime = 0;
                                        }
                                    });
                                    
                                    voiceAudio.currentTime = 0;
                                    voiceAudio.play().catch(e => console.warn('Could not play voice:', e));
                                }
                            }, cumulativeStartTime);
                            
                            // Update cumulative time for next voice
                            cumulativeStartTime += audioDuration;
                        }
                    }
                    
                    console.log(`Total voice duration: ${cumulativeStartTime}ms`);
                })().catch(e => {
                    console.error('Error scheduling voices:', e);
                });
            }
            
            // Schedule stop after full duration
            setTimeout(() => {
                clearInterval(dataIntervalId);
                console.log(`Stopping audio recording after ${totalDuration}ms (${totalDuration / 1000}s)`);
                
                // Stop all audio sources
                audioSources.forEach(({ element }) => {
                    if (element && element.pause) {
                        element.pause();
                        element.currentTime = 0;
                    }
                });
                voiceSources.forEach(({ element }) => {
                    if (element && element.pause) {
                        element.pause();
                        element.currentTime = 0;
                    }
                });
                
                // Request final data and stop
                if (this.audioRecorder && this.audioRecorder.state !== 'inactive') {
                    this.audioRecorder.requestData();
                    setTimeout(() => {
                        if (this.audioRecorder && this.audioRecorder.state !== 'inactive') {
                            this.audioRecorder.stop();
                        }
                    }, 500);
                }
            }, totalDuration + 1000); // Add buffer to ensure all audio is captured
        });
    }

    async convertWebMToMP4(webmBlob) {
        // Note: Browser-based WebM to MP4 conversion requires FFmpeg.wasm
        // For now, we'll return the WebM blob and show a note
        // Users can convert manually or we can add FFmpeg.wasm library
        
        console.warn('MP4 conversion not available in browser. Returning WebM. For MP4, use a conversion tool or FFmpeg.');
        
        // Return WebM blob (conversion would require FFmpeg.wasm library)
        return webmBlob;
    }

    async convertWebMAudioToMP3(webmBlob) {
        // Note: Browser-based WebM audio to MP3 conversion requires FFmpeg.wasm
        // For now, we'll return the WebM blob
        
        console.warn('MP3 conversion not available in browser. Returning WebM audio. For MP3, use a conversion tool or FFmpeg.');
        
        // Return WebM blob (conversion would require FFmpeg.wasm library)
        return webmBlob;
    }

    cancelExport() {
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }
        if (this.audioRecorder && this.audioRecorder.state !== 'inactive') {
            this.audioRecorder.stop();
        }
        this.isExporting = false;
        document.getElementById('exportProgress').style.display = 'none';
        document.getElementById('startExportBtn').disabled = false;
        document.getElementById('cancelExportBtn').style.display = 'none';
        document.getElementById('progressFill').style.width = '0%';
        document.getElementById('progressText').textContent = 'Preparing export...';
        document.getElementById('downloadLinks').style.display = 'none';
        document.getElementById('downloadVideoLink').style.display = 'none';
        document.getElementById('downloadAudioLink').style.display = 'none';
    }
}

// Initialize the animator when page loads
let animator;
window.addEventListener('DOMContentLoaded', () => {
    animator = new StoryAnimator();
});

// Handle unhandled promise rejections (like AbortError) gracefully
window.addEventListener('unhandledrejection', (event) => {
    // Don't log AbortError as it's usually expected (navigation, cancellation, timeout)
    if (event.reason && event.reason.name === 'AbortError') {
        console.debug('AbortError caught (likely expected):', event.reason);
        event.preventDefault(); // Prevent error from showing in console
        return;
    }
    
    // Log other unhandled rejections for debugging
    console.warn('Unhandled promise rejection:', event.reason);
    // Don't prevent default for other errors so they can be debugged
});
