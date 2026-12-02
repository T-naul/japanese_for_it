import os
from django.core.management.base import BaseCommand
from apps.materials.models import LearningMaterial, MaterialLesson
from apps.materials.processing.pipeline import PDFProcessingPipeline


class Command(BaseCommand):
    help = "Reprocess a LearningMaterial PDF with updated parser, chunker, and extractor"

    def add_arguments(self, parser):
        parser.add_argument("material_id", type=str, help="UUID of the LearningMaterial")

    def handle(self, *args, **options):
        material_id = options["material_id"]
        try:
            material = LearningMaterial.objects.get(id=material_id)
        except LearningMaterial.DoesNotExist:
            self.stderr.write(self.style.ERROR(f"LearningMaterial {material_id} not found."))
            return

        self.stdout.write(f"Reprocessing material: {material.title} ({material.id})...")
        pipeline = PDFProcessingPipeline()
        res = pipeline.run(material_id=str(material.id), force=True)
        self.stdout.write(self.style.SUCCESS(f"Successfully reprocessed material! Total chunks: {res.get('total_chunks')}"))
        material.refresh_from_db()
        for l in material.lessons.all():
            self.stdout.write(f"  Lesson {l.lesson_number}: {l.title} - Sections: {l.sections.count()}")
            for s in l.sections.all():
                grammar_count = len(s.data.get("grammar_candidates", [])) if s.data else 0
                vocab_count = len(s.data.get("vocabulary_candidates", [])) if s.data else 0
                self.stdout.write(f"    - [{s.section_type}] {s.title} (vocab={vocab_count}, grammar={grammar_count})")
