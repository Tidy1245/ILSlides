package com.ilslides.app;

import java.io.File;
import java.io.IOException;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;
import java.util.Arrays;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.Map;

/** Disposable thumbnails. Access is confined to the thumbnail worker. */
final class ThumbnailDiskCache {
    private static final int MAX_ENTRIES=4096;
    private final File directory;
    private final long limit;
    private final LinkedHashMap<String,Long> entries=new LinkedHashMap<>(16,.75f,true);
    private long size;

    ThumbnailDiskCache(File directory, long limit) {
        this.directory=directory;
        this.limit=limit;
        File[] files=directory.listFiles();
        if (files==null) return;
        Arrays.sort(files,Comparator.comparingLong(File::lastModified));
        for (File file:files) {
            if (file.getName().endsWith(".tmp")) file.delete();
            else if (file.isFile() && file.getName().endsWith(".webp")) record(file);
        }
        prune();
    }

    File get(String key) {
        File file=new File(directory,key+".webp");
        if (!file.isFile() || file.length()==0) {
            remove(file);
            return null;
        }
        record(file);
        file.setLastModified(System.currentTimeMillis());
        return file;
    }

    File put(String key, byte[] data) throws IOException {
        if (data.length>limit) return null;
        if (!directory.isDirectory() && !directory.mkdirs()) throw new IOException("Cannot create thumbnail cache");
        File file=new File(directory,key+".webp");
        File temp=File.createTempFile("thumbnail-",".tmp",directory);
        try {
            Files.write(temp.toPath(),data);
            try {
                Files.move(temp.toPath(),file.toPath(),StandardCopyOption.REPLACE_EXISTING,StandardCopyOption.ATOMIC_MOVE);
            } catch (AtomicMoveNotSupportedException e) {
                Files.move(temp.toPath(),file.toPath(),StandardCopyOption.REPLACE_EXISTING);
            }
            record(file);
            prune();
            return file;
        } finally {
            temp.delete();
        }
    }

    void remove(File file) {
        if (file.exists() && !file.delete()) return;
        Long previous=entries.remove(file.getName());
        if (previous!=null) size-=previous;
    }

    private void record(File file) {
        long length=file.length();
        Long previous=entries.put(file.getName(),length);
        size+=length-(previous==null ? 0 : previous);
    }

    private void prune() {
        var oldest=entries.entrySet().iterator();
        while ((size>limit || entries.size()>MAX_ENTRIES) && oldest.hasNext()) {
            Map.Entry<String,Long> entry=oldest.next();
            File file=new File(directory,entry.getKey());
            if (!file.exists() || file.delete()) {
                size-=entry.getValue();
                oldest.remove();
            }
        }
    }
}
