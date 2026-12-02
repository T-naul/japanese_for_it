import os
import tempfile
from django.core.management.base import BaseCommand
from apps.shadowing.models import ShadowingVideo, VideoStatus
from apps.shadowing.processing.transcription import WhisperTranscriptionService
from apps.shadowing.processing.normalizer import TranscriptNormalizer
from apps.shadowing.processing.persistence import ShadowingPersistenceService


class Command(BaseCommand):
    help = "Reprocess audio transcription and segments for a ShadowingVideo"

    def add_arguments(self, parser):
        parser.add_argument("video_id", type=str, help="UUID of the ShadowingVideo")

    def handle(self, *args, **options):
        video_id = options["video_id"]
        try:
            video = ShadowingVideo.objects.get(id=video_id)
        except ShadowingVideo.DoesNotExist:
            self.stderr.write(self.style.ERROR(f"ShadowingVideo {video_id} not found."))
            return

        self.stdout.write(f"Processing video {video.title} ({video.id})...")
        if not video.audio_file:
            self.stderr.write(self.style.ERROR("Video has no audio_file."))
            return

        temp_audio_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as tmp:
                video.audio_file.open("rb")
                tmp.write(video.audio_file.read())
                temp_audio_path = tmp.name

            self.stdout.write(f"Temporary audio saved to {temp_audio_path}. Transcribing with Whisper...")
            transcriber = WhisperTranscriptionService(model_size="base")
            raw_segments = transcriber.transcribe(temp_audio_path, language=video.language or "ja")
            self.stdout.write(f"Transcribed {len(raw_segments)} segments. Normalizing...")

            normalized_segments = TranscriptNormalizer.normalize(raw_segments)
            self.stdout.write(f"Normalized {len(normalized_segments)} segments. Persisting to DB...")

            persistence = ShadowingPersistenceService()
            persistence.persist_segments(video, normalized_segments)

            video.status = VideoStatus.READY
            video.error_message = ""
            video.save(update_fields=["status", "error_message", "updated_at"])

            self.stdout.write(self.style.SUCCESS(f"Successfully saved {video.segments.count()} segments for video {video.id}!"))

        except Exception as e:
            self.stderr.write(self.style.ERROR(f"Error during reprocess: {e}"))
            raise
        finally:
            if temp_audio_path and os.path.exists(temp_audio_path):
                os.unlink(temp_audio_path)
