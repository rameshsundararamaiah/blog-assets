import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "./ui/card";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { Loader2, ImageIcon, Download, RefreshCcw, FileText, CheckCircle2, AlertCircle } from "lucide-react";
import { useToast } from "../hooks/use-toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { Progress } from "./ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Badge } from "./ui/badge";
import axios from 'axios';
import Papa from 'papaparse';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL || "http://localhost:8001";
const API_URL = `${BACKEND_URL}/api`;

const BlogGenerator = () => {
  const { toast } = useToast();
  
  // Single Mode State
  const [loading, setLoading] = useState(false);
  const [generatedImage, setGeneratedImage] = useState(null);
  const [formData, setFormData] = useState({
    title: "Top 10 Budget-Friendly Destinations to Visit in 2025",
    prompt: "Create a colorful, minimalistic flat illustration representing the topic: 'Top 10 Budget-Friendly Destinations to Visit in 2025'. Use travel-related shapes like globes, pins, maps, and abstract landscapes. No text, no logos, no people. Aspect ratio 16:9."
  });

  // Bulk Mode State
  const [bulkJobs, setBulkJobs] = useState([]);
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);

  // Single Generation
  const handleGenerate = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/generate-image`, {
        prompt: formData.prompt
      });
      
      if (response.data.image_base64) {
        setGeneratedImage(`data:image/png;base64,${response.data.image_base64}`);
        toast({
          title: "Success",
          description: "Image generated successfully!",
        });
      }
    } catch (error) {
      console.error("Generation failed", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to generate image.",
      });
    } finally {
      setLoading(false);
    }
  };

  // Bulk CSV Upload
  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    Papa.parse(file, {
      complete: (results) => {
        // Expected format based on user description: 
        // "Title";slug;Category;"Prompt";"filename.png"
        // OR simple: Prompt,Filename
        // We will try to sniff headers or just assume position if no headers match known keys
        
        const data = results.data.filter(row => row.length > 1); // skip empty lines
        
        const jobs = data.map((row, index) => {
            // Check if object (header parsed) or array
            let prompt = "";
            let filename = `image-${index + 1}.png`;

            if (Array.isArray(row)) {
                // If CSV has no headers or specific format
                // Try to find the prompt (longest string usually) and filename (ends with .png)
                
                // Specific format check: "Title";slug;Category;"Prompt";"filename.png" (5 columns)
                if (row.length >= 4) {
                    // Assuming column 3 is prompt (index 3) and 4 is filename (index 4) if 5 cols
                    // Or trying to find column with 'png'
                    const filenameCol = row.find(c => c && c.toLowerCase().trim().endsWith('.png'));
                    if (filenameCol) filename = filenameCol.trim();

                    // Prompt is likely the longest field that isn't the filename
                    const possiblePrompts = row.filter(c => c !== filename);
                    prompt = possiblePrompts.reduce((a, b) => (a.length > b.length ? a : b), "");
                } else {
                     // Fallback 2 columns
                     prompt = row[0];
                     if (row[1]) filename = row[1];
                }
            } else {
                // Header based (if user included headers like prompt, filename)
                prompt = row.prompt || row.Prompt || row.description || row.title;
                filename = row.filename || row.Filename || row.file || row.name;
            }

            // Cleanup
            if (!filename.toLowerCase().endsWith('.png')) filename += '.png';
            // Remove quotes if they were kept
            prompt = prompt.replace(/^"|"$/g, '').replace(/^'|'$/g, '');
            filename = filename.replace(/^"|"$/g, '').replace(/^'|'$/g, '');

            return {
                id: index,
                prompt: prompt,
                filename: filename,
                status: 'pending', // pending, processing, completed, error
                result: null
            };
        });

        if (jobs.length > 0) {
            setBulkJobs(jobs);
            toast({
                title: "CSV Parsed",
                description: `Loaded ${jobs.length} jobs from file.`,
            });
        } else {
            toast({
                variant: "destructive",
                title: "Invalid CSV",
                description: "Could not find valid data rows.",
            });
        }
      },
      header: false, // Set to true if we strictly expect headers, but user example implies raw data rows maybe
      skipEmptyLines: true,
      dynamicTyping: true
    });
  };

  // Bulk Process Loop
  const processBulk = async () => {
    setBulkProcessing(true);
    setBulkProgress(0);
    
    // Process sequentially to be safe with rate limits
    const newJobs = [...bulkJobs];
    
    for (let i = 0; i < newJobs.length; i++) {
        if (newJobs[i].status === 'completed') continue; // skip already done

        newJobs[i].status = 'processing';
        setBulkJobs([...newJobs]);
        
        try {
            const response = await axios.post(`${API_URL}/generate-image`, {
                prompt: newJobs[i].prompt
            });
            
            if (response.data.image_base64) {
                newJobs[i].result = `data:image/png;base64,${response.data.image_base64}`;
                newJobs[i].status = 'completed';
            } else {
                newJobs[i].status = 'error';
                newJobs[i].error = "No image data returned";
            }
        } catch (e) {
            console.error(e);
            newJobs[i].status = 'error';
            newJobs[i].error = e.response?.data?.detail || e.message || "Unknown error";
            
            // If budget exceeded, stop the loop to prevent further failures
            if (newJobs[i].error.includes("Budget has been exceeded")) {
                 toast({
                    variant: "destructive",
                    title: "Budget Exceeded",
                    description: "Universal Key budget limit reached. Please add balance in your Profile.",
                    duration: 10000
                });
                break; // Stop processing
            }
        }
        
        setBulkJobs([...newJobs]);
        setBulkProgress(Math.round(((i + 1) / newJobs.length) * 100));
    }
    
    setBulkProcessing(false);
    toast({
        title: "Batch Complete",
        description: "All images processed.",
    });
  };

  const downloadSingle = (job) => {
    if (job.result) {
        saveAs(job.result, job.filename);
    }
  };

  const downloadAll = async () => {
    const zip = new JSZip();
    let count = 0;
    
    bulkJobs.forEach(job => {
        if (job.status === 'completed' && job.result) {
            // Remove data:image/png;base64, prefix
            const base64Data = job.result.split(',')[1];
            zip.file(job.filename, base64Data, {base64: true});
            count++;
        }
    });

    if (count === 0) {
        toast({variant: "destructive", title: "No images", description: "No completed images to download."});
        return;
    }

    const content = await zip.generateAsync({type:"blob"});
    saveAs(content, "blog-assets.zip");
  };

  return (
    <div className="container mx-auto py-10 px-4 max-w-5xl">
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">Blog Asset Generator</h1>
          <p className="text-muted-foreground">
            Create stunning AI-generated illustrations for your blog posts in seconds.
          </p>
        </div>

        <Tabs defaultValue="single" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="single">Single Generation</TabsTrigger>
                <TabsTrigger value="bulk">Bulk Upload (CSV)</TabsTrigger>
            </TabsList>

            {/* SINGLE MODE */}
            <TabsContent value="single" className="space-y-6 mt-6">
                <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-6">
                    <Card>
                    <CardHeader>
                        <CardTitle>Configuration</CardTitle>
                        <CardDescription>Enter details to generate your blog asset</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                        <Label htmlFor="title">Blog Title</Label>
                        <Input 
                            id="title" 
                            placeholder="Enter blog title" 
                            value={formData.title}
                            onChange={(e) => setFormData({...formData, title: e.target.value})}
                        />
                        </div>
                        
                        <div className="space-y-2">
                        <Label htmlFor="prompt">Image Prompt</Label>
                        <Textarea 
                            id="prompt" 
                            placeholder="Describe the image you want..." 
                            className="min-h-[150px]"
                            value={formData.prompt}
                            onChange={(e) => setFormData({...formData, prompt: e.target.value})}
                        />
                        </div>
                    </CardContent>
                    <CardFooter>
                        <Button 
                        onClick={handleGenerate} 
                        disabled={loading} 
                        className="w-full"
                        >
                        {loading ? (
                            <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Generating...
                            </>
                        ) : (
                            <>
                            <ImageIcon className="mr-2 h-4 w-4" />
                            Generate Image
                            </>
                        )}
                        </Button>
                    </CardFooter>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card className="h-full flex flex-col">
                    <CardHeader>
                        <CardTitle>Preview</CardTitle>
                        <CardDescription>Your generated asset will appear here</CardDescription>
                    </CardHeader>
                    <CardContent className="flex-1 flex items-center justify-center min-h-[300px] bg-muted/20 rounded-lg mx-6 mb-6 border-2 border-dashed">
                        {generatedImage ? (
                        <div className="relative w-full h-full flex items-center justify-center group">
                            <img 
                            src={generatedImage} 
                            alt="Generated blog asset" 
                            className="max-w-full max-h-[400px] rounded-md shadow-sm object-contain"
                            />
                        </div>
                        ) : (
                        <div className="text-center text-muted-foreground p-6">
                            <ImageIcon className="h-12 w-12 mx-auto mb-3 opacity-20" />
                            <p>No image generated yet</p>
                        </div>
                        )}
                    </CardContent>
                    {generatedImage && (
                        <CardFooter className="flex justify-between border-t pt-6">
                        <Button variant="outline" onClick={() => setGeneratedImage(null)}>
                            <RefreshCcw className="mr-2 h-4 w-4" />
                            Reset
                        </Button>
                        <Button asChild>
                            <a href={generatedImage} download="blog-asset.png">
                            <Download className="mr-2 h-4 w-4" />
                            Download
                            </a>
                        </Button>
                        </CardFooter>
                    )}
                    </Card>
                </div>
                </div>
            </TabsContent>

            {/* BULK MODE */}
            <TabsContent value="bulk" className="space-y-6 mt-6">
                <Card>
                    <CardHeader>
                        <CardTitle>Batch Processing</CardTitle>
                        <CardDescription>Upload a CSV file with "Prompt" and "Filename" columns (or raw data).</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="flex items-center gap-4 border p-4 rounded-md bg-muted/10">
                            <div className="grid w-full max-w-sm items-center gap-1.5">
                                <Label htmlFor="csv">Upload CSV</Label>
                                <Input id="csv" type="file" accept=".csv" onChange={handleFileUpload} />
                            </div>
                            <div className="flex-1">
                                <p className="text-sm text-muted-foreground">
                                    Example format: <code className="bg-muted px-1 rounded">"Prompt text", "filename.png"</code>
                                </p>
                            </div>
                        </div>

                        {bulkJobs.length > 0 && (
                            <div className="space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-lg font-medium">Queue ({bulkJobs.length} items)</h3>
                                    <div className="flex gap-2">
                                        <Button variant="outline" onClick={downloadAll} disabled={!bulkJobs.some(j => j.status === 'completed')}>
                                            <Download className="mr-2 h-4 w-4" /> Download All (Zip)
                                        </Button>
                                        <Button onClick={processBulk} disabled={bulkProcessing || bulkJobs.every(j => j.status === 'completed')}>
                                            {bulkProcessing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ImageIcon className="mr-2 h-4 w-4" />}
                                            {bulkProcessing ? "Processing..." : "Start Generation"}
                                        </Button>
                                    </div>
                                </div>
                                
                                {bulkProcessing && <Progress value={bulkProgress} className="h-2" />}

                                <div className="border rounded-md">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead className="w-[100px]">Status</TableHead>
                                                <TableHead>Filename</TableHead>
                                                <TableHead>Prompt (Preview)</TableHead>
                                                <TableHead className="text-right">Action</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {bulkJobs.map((job) => (
                                                <TableRow key={job.id}>
                                                    <TableCell>
                                                        {job.status === 'pending' && <Badge variant="outline">Pending</Badge>}
                                                        {job.status === 'processing' && <Badge className="bg-blue-500 hover:bg-blue-600"><Loader2 className="h-3 w-3 animate-spin mr-1" /> Generating</Badge>}
                                                        {job.status === 'completed' && <Badge className="bg-green-600 hover:bg-green-700"><CheckCircle2 className="h-3 w-3 mr-1" /> Done</Badge>}
                                                        {job.status === 'error' && <Badge variant="destructive"><AlertCircle className="h-3 w-3 mr-1" /> Failed</Badge>}
                                                    </TableCell>
                                                    <TableCell className="font-medium">{job.filename}</TableCell>
                                                    <TableCell className="text-muted-foreground max-w-[300px] truncate" title={job.prompt}>
                                                        {job.prompt}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {job.status === 'completed' && (
                                                            <Button size="sm" variant="ghost" onClick={() => downloadSingle(job)}>
                                                                <Download className="h-4 w-4" />
                                                            </Button>
                                                        )}
                                                        {job.status === 'error' && (
                                                            <span className="text-xs text-red-500" title={job.error}>
                                                                {job.error ? (job.error.length > 20 ? job.error.substring(0, 20) + '...' : job.error) : 'Failed'}
                                                            </span>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default BlogGenerator;
